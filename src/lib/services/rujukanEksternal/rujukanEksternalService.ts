// rujukanEksternalService — Rujukan Keluar per kunjungan (tab Rujukan Keluar IGD · Disposisi RJ).
//
// Jalur DITENTUKAN SERVER dari kunjungan:
//   • "jkn"  — penjamin BPJS + SEP terbit: payload V-Claim `Rujukan/2.0/insert` (t_rujukan) disusun di
//              sini (noSep dari SEP kunjungan, user = akun login), divalidasi aturan V-Claim, dikirim
//              DI LUAR transaksi (R4) lewat konektor audited; No. Rujukan + masa berlaku dari respons.
//   • "umum" — non-BPJS atau SEP belum terbit: surat rujukan RS, nomor internal RJK-<YYMM>-<NNNN>.
// Peserta, PPK asal, dokter perujuk (DPJP), nama diagnosa = server (anti-spoof); client hanya kirim
// isian klinis. Batal JKN → `Rujukan/delete` ke BPJS dulu, baru soft-delete lokal.
// RBAC clinical.rekammedis (Route) + ABAC careUnit (route()). Unit-agnostic.

import * as defaultDal from "@/lib/dal/rujukanEksternal/rujukanEksternalDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { listDiagnosa } from "@/lib/dal/diagnosa/diagnosaDal";
import { transaction } from "@/lib/db/prisma";
import { resolveActorNama, namaTampilPegawai } from "@/lib/services/actorName";
import { rsProfilService } from "@/lib/services/master/rsProfilService";
import { pesanGalatBpjs } from "@/lib/bpjs/bpjsShared";
import { getBpjsConfig, isBpjsMockMode } from "@/lib/bpjs/server/config";
import { insertRujukanVclaim, deleteRujukanVclaim } from "@/lib/services/bpjs/rujukanKeluar";
import { rsDayKey, rsParts } from "@/lib/time/rsTime";
import { periksaIsian, tambahHari } from "@/lib/rujukan/aturanRujukan";
import { Errors } from "@/lib/errors/appError";
import { jalankanSendiri } from "@/lib/services/kunciProses/jalankanSendiri";
import type { Actor } from "@/lib/auth/actor";
import type { InsertRujukanPayload } from "@/lib/bpjs/bpjsContracts";
import type { RujukanEksternalEntity } from "@/lib/dal/rujukanEksternal/rujukanEksternalDal";
import {
  MASA_BERLAKU_RUJUKAN_HARI,
  type JenisRujukan,
  type RujukanEksternalInput,
  type RujukanEksternalDTO,
  type RujukanDetail,
  type RujukanKonteksDTO,
} from "@/lib/schemas/rujukanEksternal/rujukanEksternal";

type Dal = typeof defaultDal;
type Kunjungan = NonNullable<Awaited<ReturnType<typeof kunjunganDal.findById>>>;

// Kode PPK RS kita saat env BPJS_KODE_PPK belum diisi (mode mock).
const PPK_ASAL_MOCK = "0301R001";

const PENJAMIN_LABEL: Record<string, string> = {
  BPJS_Non_PBI: "BPJS Non-PBI",
  BPJS_PBI: "BPJS PBI",
  Umum: "Umum",
  Asuransi: "Asuransi",
  Jamkesda: "Jamkesda",
};

function toDTO(e: RujukanEksternalEntity): RujukanEksternalDTO {
  return {
    id: e.id,
    nomor: e.nomor,
    pencatat: e.pencatat,
    createdAt: e.createdAt.toISOString(),
    detail: e.detail as unknown as RujukanDetail,
  };
}

function ymdDate(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : ""; // kolom @db.Date = tengah malam UTC
}

function samarkan(noKartu: string): string {
  const s = noKartu.trim();
  return s.length > 4 ? `•••• ${s.slice(-4)}` : s;
}

function isBpjs(k: Kunjungan): boolean {
  return k.penjaminTipe === "BPJS_Non_PBI" || k.penjaminTipe === "BPJS_PBI";
}

/** Jalur terbit + alasannya. JKN hanya bila BPJS dan SEP kunjungan sudah terbit. */
function tentukanJenis(k: Kunjungan): { jenis: JenisRujukan; alasan: string | null } {
  if (!isBpjs(k)) return { jenis: "umum", alasan: "Penjamin kunjungan bukan BPJS — surat rujukan RS tanpa V-Claim." };
  if (!k.sep || k.sep.status !== "Terbit" || !k.sep.noSep) {
    return { jenis: "umum", alasan: "SEP kunjungan belum terbit — rujukan V-Claim membutuhkan No. SEP." };
  }
  return { jenis: "jkn", alasan: null };
}

export function makeRujukanEksternalService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function assertKunjungan(kunjunganId: string): Promise<Kunjungan> {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function assertMilik(kunjunganId: string, itemId: string): Promise<RujukanEksternalEntity> {
    const item = await dal.findById(itemId);
    if (!item || item.kunjunganId !== kunjunganId || item.deletedAt) {
      throw Errors.notFound("Rujukan tidak ditemukan");
    }
    return item;
  }

  function ppkAsal(): string {
    const kode = getBpjsConfig().kodePpk;
    return kode && kode !== "00000000" ? kode : PPK_ASAL_MOCK;
  }

  async function dokterPerujuk(k: Kunjungan, actor: Actor): Promise<string> {
    if (k.dpjpId) {
      const d = await dal.findDokterNama(k.dpjpId);
      if (d?.pegawai) return namaTampilPegawai(d.pegawai);
    }
    return resolveActorNama(actor);
  }

  function peserta(k: Kunjungan) {
    return {
      nama: k.pasien?.nama ?? "",
      noKartu: k.sep?.noKartu ?? "",
      noMr: k.pasien?.noRm ?? "",
      tglLahir: ymdDate(k.pasien?.tanggalLahir),
      kelamin: k.pasien?.gender === "P" ? "Perempuan" : k.pasien?.gender === "L" ? "Laki-Laki" : "",
      jnsPeserta: PENJAMIN_LABEL[k.penjaminTipe] ?? k.penjaminTipe,
    };
  }

  /** GET — rujukan keluar aktif per kunjungan (terbaru dulu). */
  async function list(kunjunganId: string, _actor: Actor): Promise<RujukanEksternalDTO[]> {
    await assertKunjungan(kunjunganId);
    const rows = await dal.list(kunjunganId);
    return rows.map(toDTO);
  }

  /** GET konteks — bahan form rujukan (jalur, SEP, peserta, asal, dokter, diagnosa, hari ini). */
  async function konteks(kunjunganId: string, actor: Actor): Promise<RujukanKonteksDTO> {
    const k = await assertKunjungan(kunjunganId);
    const { jenis, alasan } = tentukanJenis(k);
    const [diag, rs, dokter, user] = await Promise.all([
      listDiagnosa(kunjunganId),
      rsProfilService.get(),
      dokterPerujuk(k, actor),
      resolveActorNama(actor),
    ]);
    const p = peserta(k);
    return {
      jenis,
      alasanUmum: alasan,
      sep: jenis === "jkn" && k.sep?.noSep
        ? { noSep: k.sep.noSep, tglSep: ymdDate(k.sep.tglSep), jnsPelayanan: k.sep.jnsPelayanan === "RawatInap" ? "1" : "2" }
        : null,
      peserta: {
        nama: p.nama, noKartuSamar: samarkan(p.noKartu), noMr: p.noMr,
        tglLahir: p.tglLahir, kelamin: p.kelamin, jnsPeserta: p.jnsPeserta,
      },
      asal: { kode: ppkAsal(), nama: rs.nama },
      dokterPerujuk: dokter,
      user,
      diagnosa: diag.map((d) => ({ id: d.id, kode: d.kodeIcd10, nama: d.namaDiagnosis, tipe: d.tipe, status: d.status })),
      hariIni: rsDayKey(new Date()),
    };
  }

  const sendirian = <T>(kunjunganId: string, kerja: () => Promise<T>) =>
    jalankanSendiri(`rujukan-keluar:${kunjunganId}`, "Rujukan pasien ini sedang diproses. Tunggu sebentar, lalu muat ulang daftarnya.", kerja);

  /** POST — terbitkan rujukan. JKN: V-Claim dulu (di luar tx), lalu simpan snapshot respons. */
  async function terbitkan(
    kunjunganId: string, input: RujukanEksternalInput, actor: Actor,
  ): Promise<RujukanEksternalDTO> {
    const k = await assertKunjungan(kunjunganId);
    if (k.status === "Cancelled") throw Errors.forbiddenState("Kunjungan dibatalkan — rujukan tidak dapat diterbitkan.");
    const { jenis } = tentukanJenis(k);
    const hariIni = rsDayKey(new Date());
    const tglSep = jenis === "jkn" ? ymdDate(k.sep?.tglSep) : undefined;

    const galat = periksaIsian(input, { jenis, hariIni, tglSep });
    if (Object.keys(galat).length) throw Errors.validation(Object.values(galat)[0], { fields: galat });

    // Diagnosa rujukan wajib salah satu diagnosa aktif kunjungan; nama dari DB (anti-spoof).
    const diag = (await listDiagnosa(kunjunganId)).find((d) => d.kodeIcd10 === input.diagnosa.kode);
    if (!diag) {
      throw Errors.validation("Diagnosa rujukan harus salah satu diagnosa kunjungan ini.", {
        fields: { diagnosa: "Pilih diagnosa dari daftar diagnosa kunjungan." },
      });
    }

    // Cegah terbit ganda (klik dua kali / dua tab): tujuan + tanggal + diagnosa sama.
    const kunciTujuan = (input.tujuanRujukan.kode || input.tujuanRujukan.nama).toLowerCase();
    const ganda = (await dal.list(kunjunganId)).some((r) => {
      const d = r.detail as unknown as RujukanDetail;
      return d.tglRujukan === input.tglRujukan
        && d.diagnosa?.kode === input.diagnosa.kode
        && (d.tujuanRujukan?.kode || d.tujuanRujukan?.nama || "").toLowerCase() === kunciTujuan;
    });
    if (ganda) throw Errors.conflict("Rujukan ke faskes yang sama dengan tanggal dan diagnosa ini sudah terbit.");

    const prb = input.tipeRujukan === "2";
    const poli = prb ? { kode: "", nama: "" } : input.poliTujuan;
    const [rs, dokter, pencatat] = await Promise.all([rsProfilService.get(), dokterPerujuk(k, actor), resolveActorNama(actor)]);
    const asal = { kode: ppkAsal(), nama: rs.nama };
    const p = peserta(k);
    const now = new Date();
    const { year, month } = rsParts(now);
    const yy = String(year % 100).padStart(2, "0");
    const mm = String(month).padStart(2, "0");

    let noRujukan: string;
    let tglBerlaku = tambahHari(input.tglRujukan, MASA_BERLAKU_RUJUKAN_HARI);
    let tujuan = { kode: input.tujuanRujukan.kode, nama: input.tujuanRujukan.nama };
    let poliFinal = poli;
    let diagFinal = { kode: diag.kodeIcd10, nama: diag.namaDiagnosis };

    if (jenis === "jkn") {
      const payload: InsertRujukanPayload = {
        noSep: k.sep!.noSep!,
        tglRujukan: input.tglRujukan,
        tglRencanaKunjungan: input.tglRencanaKunjungan,
        ppkDirujuk: input.tujuanRujukan.kode.toUpperCase(),
        jnsPelayanan: input.jnsPelayanan,
        catatan: input.catatan,
        diagRujukan: diag.kodeIcd10,
        tipeRujukan: input.tipeRujukan,
        poliRujukan: poli.kode,
        user: pencatat,
      };
      // Nomor tiruan hanya untuk mode mock (prod: No. Rujukan dari respons BPJS).
      const seq = isBpjsMockMode() ? await dal.nextSeq(`RUJ-${yy}${mm}`) : 0;
      const ws = await insertRujukanVclaim(
        payload,
        { actor: actor.userId, actorRole: actor.roles[0] ?? "clinical", noKartu: p.noKartu },
        {
          noRujukan: `${asal.kode}${mm}${yy}B${String(seq).padStart(6, "0")}`,
          tglBerlakuKunjungan: tglBerlaku,
          asal,
          tujuanNama: input.tujuanRujukan.nama,
          poliNama: poli.nama,
          diagNama: diag.namaDiagnosis,
          peserta: { ...p, asuransi: null, hakKelas: null },
        },
      );
      if (!ws.ok) throw Errors.validation(`BPJS: ${pesanGalatBpjs(ws.error)}`, { rujukanReject: ws.error });
      const r = ws.value.response?.rujukan;
      if (!r?.noRujukan) throw Errors.upstream("Respons V-Claim tidak memuat No. Rujukan.");
      noRujukan = r.noRujukan;
      tglBerlaku = r.tglBerlakuKunjungan || tglBerlaku;
      tujuan = { kode: r.tujuanRujukan?.kode || tujuan.kode, nama: r.tujuanRujukan?.nama || tujuan.nama };
      if (!prb && r.poliTujuan?.kode) poliFinal = { kode: r.poliTujuan.kode, nama: poli.nama || r.poliTujuan.nama };
      if (r.diagnosa?.kode) diagFinal = { kode: r.diagnosa.kode, nama: diag.namaDiagnosis };
    } else {
      const seq = await dal.nextSeq(`RJK-${yy}${mm}`);
      noRujukan = `RJK-${yy}${mm}-${String(seq).padStart(4, "0")}`;
    }

    const detail: RujukanDetail = {
      jenis,
      noRujukan,
      tglRujukan: input.tglRujukan,
      tglRencanaKunjungan: input.tglRencanaKunjungan,
      tglBerlakuKunjungan: tglBerlaku,
      jnsPelayanan: input.jnsPelayanan,
      tipeRujukan: input.tipeRujukan,
      catatan: input.catatan || undefined,
      asalRujukan: asal,
      tujuanRujukan: tujuan,
      poliTujuan: poliFinal,
      diagnosa: diagFinal,
      peserta: p,
      dokterPerujuk: dokter,
      noSep: jenis === "jkn" ? k.sep?.noSep ?? undefined : undefined,
      terbitAt: now.toISOString(),
      pencatat,
    };
    const row = await transaction((tx) =>
      dal.create({
        kunjunganId,
        nomor: noRujukan,
        detail,
        pencatat,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx),
    );
    return toDTO(row);
  }

  /** DELETE — batalkan rujukan. JKN → V-Claim `Rujukan/delete` dulu (gagal = lokal tak diubah). */
  async function batalkan(kunjunganId: string, itemId: string, actor: Actor): Promise<void> {
    await assertKunjungan(kunjunganId);
    const item = await assertMilik(kunjunganId, itemId);
    const d = item.detail as unknown as RujukanDetail;
    // Baris lama tanpa `jenis` belum pernah dikirim ke V-Claim → cukup dibatalkan lokal.
    if (d.jenis === "jkn") {
      const user = await resolveActorNama(actor);
      const ws = await deleteRujukanVclaim(
        { noRujukan: item.nomor, user },
        { actor: actor.userId, actorRole: actor.roles[0] ?? "clinical" },
      );
      if (!ws.ok) throw Errors.validation(`BPJS: ${pesanGalatBpjs(ws.error)}`, { rujukanReject: ws.error });
    }
    await dal.softDelete(itemId);
  }

  return {
    list,
    konteks,
    create: (kunjunganId: string, input: RujukanEksternalInput, actor: Actor) =>
      sendirian(kunjunganId, () => terbitkan(kunjunganId, input, actor)),
    remove: (kunjunganId: string, itemId: string, actor: Actor) =>
      sendirian(kunjunganId, () => batalkan(kunjunganId, itemId, actor)),
  };
}

export const rujukanEksternalService = makeRujukanEksternalService();
