// informedConsentService — tab Informed Consent (persetujuan/penolakan tindakan per kunjungan).
// Per-item tambah/hapus(soft); IMMUTABLE (tanpa update). Petugas = nama actor (user login).
// RBAC di Route: clinical.consent (read/create/delete). ABAC careUnit di route() choke-point (clinical.*).
//
// Format 2 (2026-12-12): server memeriksa kelengkapan penjelasan UU 17/2023 Ps. 293 (periksaIc, aturan
// yang sama dengan form), menerbitkan No. formulir IC-<YYMM>-<NNNN>, mengambil identitas penanda
// "Pasien Sendiri" dari data pasien, dan mengonversi jam form (jam dinding RS) via parseClientDateTime.
// Kolom format lama tetap diisi dari butir yang sepadan (tujuan/alternatif/risiko/konsekuensi tolak).

import * as defaultDal from "@/lib/dal/informedConsent/informedConsentDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { transaction } from "@/lib/db/prisma";
import { resolveActorNama } from "@/lib/services/actorName";
import { Errors } from "@/lib/errors/appError";
import { parseClientDateTime, rsParts } from "@/lib/time/rsTime";
import { HUBUNGAN_SENDIRI, periksaIc, type KodeButir } from "@/lib/informed-consent/aturanIc";
import { simpanSekali } from "@/lib/errors/unik";
import { pastikanDokter } from "@/lib/services/dokterKunjungan/dokterKunjunganService";
import type { Actor } from "@/lib/auth/actor";
import type {
  InformedConsentDTO, InformedConsentDetailDTO, InformedConsentParsed, PenandaDetailDTO,
} from "@/lib/schemas/informedConsent/informedConsent";
import { bacaInformasi, bacaPenanda, bacaPenerjemah, bacaTtdLain } from "./isiFormulir";
import { hitungSidik } from "./sidikIsi";

type Dal = typeof defaultDal;
type ConsentRow = Awaited<ReturnType<typeof defaultDal.list>>[number];
type ConsentFull = NonNullable<Awaited<ReturnType<typeof defaultDal.findById>>>;

const pad = (n: number) => String(n).padStart(2, "0");

function toDTO(c: ConsentRow): InformedConsentDTO {
  return {
    id: c.id,
    noFormulir: c.noFormulir,
    format: c.informasi != null ? 2 : 1,
    tindakanId: c.tindakanId ?? null,
    tindakanNama: c.tindakanNama,
    tindakanKategori: c.tindakanKategori ?? null,
    informasi: bacaInformasi(c.informasi),
    pertanyaanPasien: c.pertanyaanPasien ?? null,
    tujuan: c.tujuan ?? null,
    manfaat: c.manfaat ?? null,
    risiko: c.risiko,
    risikoLain: c.risikoLain ?? null,
    alternatif: c.alternatif ?? null,
    konsekuensiTolak: c.konsekuensiTolak ?? null,
    keputusan: c.keputusan === "menolak" ? "menolak" : "setuju",
    alasanTolak: c.alasanTolak ?? null,
    penandaHubungan: c.penandaHubungan,
    penandaNama: c.penandaNama,
    penandaDetail: bacaPenanda(c.penandaDetail),
    penerjemah: bacaPenerjemah(c.penerjemah),
    saksi1: c.saksi1 ?? null,
    saksi2: c.saksi2 ?? null,
    namaDokter: c.namaDokter,
    pemberiInformasi: c.pemberiInformasi ?? null,
    signatureMethod: c.signatureMethod ?? null,
    hasSignature: c.signatureMethod != null,
    signedAt: c.signedAt?.toISOString() ?? null,
    waktuPersetujuan: c.waktuPersetujuan.toISOString(),
    petugas: c.petugas,
    createdAt: c.createdAt.toISOString(),
  };
}

/** Jam dinding RS kini "YYYY-MM-DDTHH:mm". */
function sekarangRs(): string {
  const p = rsParts(new Date());
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

export function makeInformedConsentService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function muatKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function list(kunjunganId: string, _actor: Actor): Promise<InformedConsentDTO[]> {
    await muatKunjungan(kunjunganId);
    const rows = await dal.list(kunjunganId);
    return rows.map(toDTO);
  }

  async function getDetail(kunjunganId: string, itemId: string, _actor: Actor): Promise<InformedConsentDetailDTO> {
    const k = await muatKunjungan(kunjunganId);
    const item: ConsentFull | null = await dal.findById(itemId);
    if (!item || item.kunjunganId !== kunjunganId || item.deletedAt) {
      throw Errors.notFound("Persetujuan tidak ditemukan");
    }
    const p = k.pasien;
    return {
      ...toDTO(item),
      signatureData: item.signatureData ?? null,
      ttdDokter: bacaTtdLain(item.ttdLain, "dokter"),
      ttdSaksi: bacaTtdLain(item.ttdLain, "saksi"),
      sidik: item.sidikIsi,
      isiUtuh: item.sidikIsi === null || item.sidikIsi === hitungSidik(item),
      pasien: p
        ? {
            nama: p.nama,
            noRm: p.noRm,
            tanggalLahir: p.tanggalLahir ? p.tanggalLahir.toISOString().slice(0, 10) : null, // kolom DATE
            jenisKelamin: p.gender === "L" || p.gender === "P" ? p.gender : null,
          }
        : null,
    };
  }

  async function tersimpanOleh(kunjunganId: string, id: string | undefined, actor: Actor): Promise<ConsentRow | null> {
    const row = id ? await dal.findRingkas(id) : null;
    return row?.kunjunganId === kunjunganId && row.authorUserId === actor.userId && !row.deletedAt ? row : null;
  }

  async function add(
    kunjunganId: string, input: InformedConsentParsed, actor: Actor, permintaanId?: string,
  ): Promise<InformedConsentDTO> {
    const k = await muatKunjungan(kunjunganId);
    const dokter = await pastikanDokter(input.dokterPelaksanaId, "Dokter pelaksana", "dokter");
    const pemberi = input.pemberiInformasiId && input.pemberiInformasiId !== dokter.pegawaiId
      ? await pastikanDokter(input.pemberiInformasiId, "Pemberi informasi", "pemberi")
      : null;

    const sendiri = input.penanda.hubungan === HUBUNGAN_SENDIRI;
    const galat = periksaIc({
      tindakanNama: input.tindakan.nama,
      dokterPelaksana: dokter.nama,
      pemberiInformasi: pemberi?.nama ?? null,
      informasi: input.informasi,
      penandaHubungan: input.penanda.hubungan,
      penandaNama: input.penanda.nama,
      pakaiPenerjemah: !!input.penerjemah,
      penerjemahNama: input.penerjemah?.nama,
      penerjemahBahasa: input.penerjemah?.bahasa,
      keputusan: input.keputusan,
      saksiPetugas: input.saksiPetugas,
      waktu: input.waktuPersetujuan,
    }, sekarangRs());
    const pesan = Object.values(galat);
    if (pesan.length) throw Errors.validation(pesan[0], { fields: galat });

    const waktu = parseClientDateTime(input.waktuPersetujuan);
    if (!waktu) throw Errors.validation("Waktu persetujuan tidak valid.", { fields: { waktu: "Waktu tidak valid." } });

    // Identitas "Pasien Sendiri" = data pasien (anti-spoof); wali/keluarga = isian.
    const p = k.pasien;
    const penandaNama = sendiri ? (p?.nama ?? input.penanda.nama) : input.penanda.nama;
    const penandaDetail: PenandaDetailDTO = sendiri
      ? {
          jenisKelamin: p?.gender === "L" || p?.gender === "P" ? p.gender : undefined,
          tglLahir: p?.tanggalLahir ? p.tanggalLahir.toISOString().slice(0, 10) : undefined,
          alamat: input.penanda.alamat,
          telepon: input.penanda.telepon,
        }
      : {
          jenisKelamin: input.penanda.jenisKelamin,
          tglLahir: input.penanda.tglLahir,
          alamat: input.penanda.alamat,
          telepon: input.penanda.telepon,
        };

    const isi = (kode: KodeButir) => input.informasi.find((b) => b.kode === kode)?.isi.trim() || null;
    const informasi = input.informasi
      .filter((b) => b.isi.trim())
      .map((b) => ({ kode: b.kode, isi: b.isi.trim(), dipahami: b.dipahami }));

    const kini = new Date().toISOString();
    const ttdLain: Record<string, { metode: string; data: string; at: string }> = {};
    if (input.ttd.dokter) ttdLain.dokter = { ...input.ttd.dokter, at: kini };
    if (input.ttd.saksi) ttdLain.saksi = { ...input.ttd.saksi, at: kini };

    const petugas = await resolveActorNama(actor);
    const rp = rsParts(waktu);
    const scope = `IC-${String(rp.year).slice(2)}${pad(rp.month)}`;

    const simpan = () => transaction(async (tx) => {
      const seq = await dal.nextSeq(scope, tx);
      const formulir = {
        id: permintaanId,
        kunjunganId,
        noFormulir: `${scope}-${String(seq).padStart(4, "0")}`,
        tindakanId: input.tindakan.id ?? null,
        tindakanNama: input.tindakan.nama,
        tindakanKategori: input.tindakan.kategori ?? null,
        tujuan: isi("tujuan"),
        manfaat: null,
        risiko: [],
        risikoLain: isi("risiko"),
        alternatif: isi("alternatif"),
        konsekuensiTolak: isi("risiko_tanpa_tindakan"),
        pertanyaanPasien: input.pertanyaanPasien ?? null,
        keputusan: input.keputusan,
        alasanTolak: input.keputusan === "menolak" ? (input.alasanTolak ?? null) : null,
        penandaHubungan: input.penanda.hubungan,
        penandaNama,
        saksi1: input.saksiPetugas,
        saksi2: input.saksiPasien ?? null,
        namaDokter: dokter.nama,
        dokterPegawaiId: dokter.pegawaiId,
        pemberiInformasi: pemberi?.nama ?? null,
        pemberiPegawaiId: pemberi?.pegawaiId ?? null,
        signatureMethod: input.ttd.penanda?.metode ?? null,
        signatureData: input.ttd.penanda?.data ?? null,
        signedAt: input.ttd.penanda ? new Date() : null,
        informasi,
        penandaDetail: JSON.parse(JSON.stringify(penandaDetail)),
        penerjemah: input.penerjemah ? { nama: input.penerjemah.nama, bahasa: input.penerjemah.bahasa } : undefined,
        ttdLain: Object.keys(ttdLain).length ? ttdLain : undefined,
        waktuPersetujuan: waktu,
        petugas,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      };
      return dal.create({ ...formulir, sidikIsi: hitungSidik(formulir) }, tx);
    });
    return toDTO(await simpanSekali(simpan, () => tersimpanOleh(kunjunganId, permintaanId, actor)));
  }

  async function remove(kunjunganId: string, itemId: string, _actor: Actor): Promise<void> {
    await muatKunjungan(kunjunganId);
    const item = await dal.findById(itemId);
    if (!item || item.kunjunganId !== kunjunganId || item.deletedAt) {
      throw Errors.notFound("Persetujuan tidak ditemukan");
    }
    await dal.softDelete(itemId);
  }

  return { list, getDetail, add, remove };
}

export const informedConsentService = makeInformedConsentService();
