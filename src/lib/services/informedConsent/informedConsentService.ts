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
import { HUBUNGAN_SENDIRI, KODE_BUTIR, periksaIc, type KodeButir } from "@/lib/informed-consent/aturanIc";
import type { Actor } from "@/lib/auth/actor";
import type {
  ButirInformasiDTO, InformedConsentDTO, InformedConsentDetailDTO, InformedConsentParsed, PenandaDetailDTO,
} from "@/lib/schemas/informedConsent/informedConsent";

type Dal = typeof defaultDal;
type ConsentRow = Awaited<ReturnType<typeof defaultDal.list>>[number];
type ConsentFull = NonNullable<Awaited<ReturnType<typeof defaultDal.findById>>>;

const pad = (n: number) => String(n).padStart(2, "0");
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

function bacaInformasi(v: unknown): ButirInformasiDTO[] {
  if (!Array.isArray(v)) return [];
  const kode = new Set<string>(KODE_BUTIR);
  return v.flatMap((b) =>
    isObj(b) && typeof b.kode === "string" && kode.has(b.kode)
      ? [{ kode: b.kode as KodeButir, isi: String(b.isi ?? ""), dipahami: b.dipahami === true }]
      : [],
  );
}

function bacaPenanda(v: unknown): PenandaDetailDTO | null {
  if (!isObj(v)) return null;
  const jk = v.jenisKelamin === "L" || v.jenisKelamin === "P" ? v.jenisKelamin : undefined;
  return { jenisKelamin: jk, tglLahir: str(v.tglLahir), alamat: str(v.alamat), telepon: str(v.telepon) };
}

function toDTO(c: ConsentRow): InformedConsentDTO {
  const informasi = bacaInformasi(c.informasi);
  const pj = isObj(c.penerjemah) && str(c.penerjemah.nama)
    ? { nama: String(c.penerjemah.nama), bahasa: String(c.penerjemah.bahasa ?? "") }
    : null;
  return {
    id: c.id,
    noFormulir: c.noFormulir,
    format: c.informasi != null ? 2 : 1,
    tindakanId: c.tindakanId ?? null,
    tindakanNama: c.tindakanNama,
    tindakanKategori: c.tindakanKategori ?? null,
    informasi,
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
    penerjemah: pj,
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

function ttdData(v: unknown, kunci: "dokter" | "saksi"): string | null {
  return isObj(v) && isObj(v[kunci]) ? (str(v[kunci].data) ?? null) : null;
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
      ttdDokter: ttdData(item.ttdLain, "dokter"),
      ttdSaksi: ttdData(item.ttdLain, "saksi"),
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

  async function add(kunjunganId: string, input: InformedConsentParsed, actor: Actor): Promise<InformedConsentDTO> {
    const k = await muatKunjungan(kunjunganId);
    if (k.status === "Cancelled") throw Errors.validation("Kunjungan sudah dibatalkan.");

    const sendiri = input.penanda.hubungan === HUBUNGAN_SENDIRI;
    const galat = periksaIc({
      tindakanNama: input.tindakan.nama,
      dokterPelaksana: input.dokterPelaksana,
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

    const row = await transaction(async (tx) => {
      const seq = await dal.nextSeq(scope, tx);
      return dal.create({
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
        namaDokter: input.dokterPelaksana,
        pemberiInformasi: input.pemberiInformasi ?? null,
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
      }, tx);
    });
    return toDTO(row);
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
