// kontrasService — keamanan media kontras di Radiologi: skrining → keputusan, pemberian zat, reaksi.
// Rekomendasi, eGFR, jenis, dan derajat dihitung ULANG di sini (bukan dari layar) dengan aturan yang sama
// (lib/radiologi/kontras). Reaksi milik PASIEN; reaksi alergi ikut dicatat di daftar alergi kunjungan supaya
// terbaca dokter di unit lain. Reaksi fisiologis tidak masuk daftar alergi. RBAC di Route
// (ancillary.rad.worklist); tulis = petugas ter-assign Radiologi.

import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as alergiDal from "@/lib/dal/asesmenMedis/asesmenAlergiDal";
import * as defaultDal from "@/lib/dal/rad/kontrasDal";
import * as radOrderDal from "@/lib/dal/rad/radOrderDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { systemClock, type Clock } from "@/lib/core/clock";
import { Errors } from "@/lib/errors/appError";
import type { Actor } from "@/lib/auth/actor";
import {
  bacaAlergen, daftarTanya, nilaiSkrining, peringatanZat, syaratKeputusan, tingkatTertinggi,
  type IsianSkrining, type Keputusan, type ReaksiRingkas, type Rekomendasi, type Tingkat,
} from "@/lib/radiologi/kontras/aturanKontras";
import {
  gejalaDari, LABEL_DERAJAT, LABEL_GOLONGAN, nilaiGejala, zatDari,
  type Awitan, type Derajat, type Golongan, type JenisReaksi, type Luaran, type Pencegahan, type Regimen, type Rute,
} from "@/lib/radiologi/kontras/katalogKontras";
import { hitungEgfr, type Kreatinin } from "@/lib/ginjal/fungsiGinjal";
import { resolveActorNama } from "@/lib/services/actorName";
import { fungsiGinjalService } from "@/lib/services/ginjal/fungsiGinjalService";
import { kirimanMilik, simpanKiriman, tolakTerhapus } from "@/lib/services/kiriman/simpanKiriman";
import { assertActorAssignedToRad, radAssignmentBypassed, resolveValidatorNama } from "@/lib/services/rad/radAssignment";
import { usiaTahun } from "@/lib/pasien/usia";
import { parseClientDateTime, rsDayKey } from "@/lib/time/rsTime";
import type {
  AlergiPasienDTO, HapusKontrasInput, KontrasDTO, KreatininDTO, PemberianKontrasDTO, PemberianKontrasInput,
  ReaksiKontrasDTO, ReaksiKontrasInput, SkriningKontrasDTO, SkriningKontrasInput, VitalReaksi,
} from "@/lib/schemas/rad/kontras";

type Dal = typeof defaultDal;
type Baris = { authorUserId: string | null };
type Kiriman = Baris & { radOrderId: string; deletedAt?: Date | null };

const UNIT: Record<string, string> = { IGD: "IGD", RawatJalan: "Rawat Jalan", RawatInap: "Rawat Inap" };
const SELISIH_MENIT = 5; // toleransi jam perangkat

const bisaHapus = (b: Baris, actor: Actor) => radAssignmentBypassed(actor) || (!!b.authorUserId && b.authorUserId === actor.userId);

const toKreatinin = (k: Kreatinin | null): KreatininDTO | null =>
  k && k.mgdl !== null ? { nilai: Math.round(k.mgdl * 100) / 100, satuan: "mg/dL", at: k.pada, tulisan: k.tulisan ?? null } : null;

const toSkrining = (s: defaultDal.SkriningEntity): SkriningKontrasDTO => ({
  id: s.id,
  isian: s.isian as unknown as IsianSkrining,
  egfr: s.egfr,
  rekomendasi: s.rekomendasi as unknown as Rekomendasi[],
  tingkat: s.tingkat as Tingkat,
  keputusan: s.keputusan as Keputusan,
  pencegahan: s.pencegahan as Pencegahan[],
  regimen: s.regimen as Regimen | null,
  alasan: s.alasan,
  dokter: s.dokterNama ? { pegawaiId: s.dokterPegawaiId, nama: s.dokterNama } : null,
  petugas: s.petugas,
  createdAt: s.createdAt.toISOString(),
});

const toPemberian = (p: defaultDal.PemberianEntity, actor: Actor): PemberianKontrasDTO => ({
  id: p.id,
  golongan: p.golongan as Golongan,
  zat: p.zat,
  konsentrasi: p.konsentrasi,
  dosisMl: p.dosisMl,
  rute: p.rute as Rute,
  noBatch: p.noBatch,
  diberikanAt: p.diberikanAt.toISOString(),
  alasanZat: p.alasanZat,
  observasi: p.observasiHasil && p.observasiAt
    ? { hasil: p.observasiHasil as "TidakAdaReaksi" | "AdaReaksi", at: p.observasiAt.toISOString(), oleh: p.observasiOleh ?? "—" }
    : null,
  petugas: p.petugas,
  createdAt: p.createdAt.toISOString(),
  bisaHapus: bisaHapus(p, actor),
});

const toReaksi = (r: defaultDal.ReaksiEntity, radOrderId: string, actor: Actor): ReaksiKontrasDTO => ({
  id: r.id,
  pemberianId: r.pemberianId,
  orderIni: r.radOrderId === radOrderId,
  golongan: r.golongan as Golongan,
  zat: r.zat,
  waktuRiwayat: r.waktuRiwayat,
  mulaiAt: r.mulaiAt?.toISOString() ?? null,
  awitan: r.awitan as Awitan,
  gejala: r.gejala,
  jenis: r.jenis as JenisReaksi,
  derajat: r.derajat as Derajat,
  bahayaKulit: r.bahayaKulit,
  penanganan: r.penanganan,
  vital: r.vital as unknown as VitalReaksi | null,
  luaran: r.luaran as Luaran,
  triptase: r.triptase,
  rujukAlergi: r.rujukAlergi,
  catatan: r.catatan,
  petugas: r.petugas,
  createdAt: r.createdAt.toISOString(),
  bisaHapus: bisaHapus(r, actor),
});

const toRingkas = (r: defaultDal.ReaksiEntity): ReaksiRingkas => ({
  golongan: r.golongan as Golongan, zat: r.zat, jenis: r.jenis as JenisReaksi, derajat: r.derajat as Derajat,
  awitan: r.awitan as Awitan, bahayaKulit: r.bahayaKulit,
});

export function makeKontrasService(deps: { dal?: Dal; clock?: Clock } = {}) {
  const dal = deps.dal ?? defaultDal;
  const clock = deps.clock ?? systemClock;

  async function muatOrder(radId: string) {
    const order = await radOrderDal.findById(radId);
    if (!order || order.deletedAt) throw Errors.notFound("Order radiologi tidak ditemukan");
    const kunjungan = await kunjunganDal.findById(order.kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return { order, pasien: kunjungan.pasien };
  }

  /** Order boleh ditulis akun ini: belum dibatalkan + SDM Assignment Radiologi. */
  async function muatUntukTulis(radId: string, actor: Actor) {
    const m = await muatOrder(radId);
    if (["Ditolak", "Dibatalkan"].includes(m.order.status)) throw Errors.conflict("Order sudah dibatalkan");
    await assertActorAssignedToRad(actor, m.order.radKode);
    return m;
  }

  /** Alergi rekam medis + pendaftaran, satu per alergen (terbaru menang), tanpa yang berasal dari reaksi tercatat. */
  async function alergiPasien(pasienId: string, reaksi: defaultDal.ReaksiEntity[]): Promise<AlergiPasienDTO[]> {
    const [rm, awal] = await Promise.all([dal.listAlergiPasien(pasienId), dal.listAlergiAwal(pasienId)]);
    const dariReaksi = new Set(reaksi.map((r) => r.asesmenAlergiId));
    const semua = [
      ...rm.filter((a) => !dariReaksi.has(a.id)).map((a) => ({
        allergen: a.allergen, reaksi: a.reactions, derajat: a.severity as string | null, asal: UNIT[a.kunjungan.unit] ?? a.kunjungan.unit, at: a.createdAt,
      })),
      ...awal.map((a) => ({ allergen: a.nama, reaksi: a.reaksi ? [a.reaksi] : [], derajat: a.tingkat, asal: "Pendaftaran", at: a.createdAt })),
    ];
    const lihat = new Set<string>();
    return semua.flatMap(({ at, ...a }) => {
      const kunci = a.allergen.trim().toLowerCase();
      if (!kunci || lihat.has(kunci)) return [];
      lihat.add(kunci);
      const b = bacaAlergen(a.allergen);
      return [{ ...a, tanggal: at.toISOString(), kontras: b.kontras ? { golongan: b.golongan, zat: b.zat } : null }];
    });
  }

  const kreatininLab = async (pasienId: string): Promise<Kreatinin | null> =>
    (await fungsiGinjalService.riwayatKreatinin(pasienId))[0] ?? null;

  async function get(radId: string, actor: Actor): Promise<KontrasDTO> {
    const { order, pasien } = await muatOrder(radId);
    const [skrining, pemberian, reaksi, kr] = await Promise.all([
      dal.skriningTerakhir(radId), dal.listPemberian(radId), dal.listReaksiPasien(pasien.id), kreatininLab(pasien.id),
    ]);
    return {
      kunjunganId: order.kunjunganId,
      skrining: skrining ? toSkrining(skrining) : null,
      pemberian: pemberian.map((p) => toPemberian(p, actor)),
      reaksi: reaksi.map((r) => toReaksi(r, radId, actor)),
      alergi: await alergiPasien(pasien.id, reaksi),
      kreatinin: toKreatinin(kr),
      kreatininTakTerbaca: kr?.mgdl === null ? kr.tulisan ?? null : null,
    };
  }

  async function kirim<T extends Kiriman>(
    { radId, actor, permintaanId, nama }: { radId: string; actor: Actor; permintaanId?: string; nama: string },
    simpan: () => Promise<T>,
    cari: (id: string) => Promise<T | null>,
  ): Promise<KontrasDTO> {
    await simpanKiriman(simpan, async () => {
      const baris = await kirimanMilik(permintaanId, actor, cari);
      return baris?.radOrderId === radId ? tolakTerhapus(baris, nama) : null;
    });
    return get(radId, actor);
  }

  async function buatSkrining(radId: string, input: SkriningKontrasInput, actor: Actor, id?: string) {
    const { order, pasien } = await muatUntukTulis(radId, actor);
    const { isian: s } = input;
    const kini = clock.now();
    const gender = pasien.gender as "L" | "P";
    const usia = usiaTahun(pasien.tanggalLahir?.toISOString(), rsDayKey(kini));

    const tanya = daftarTanya(s.golongan, { gender, usia });
    if (tanya.some((t) => s[t.k] === null)) throw Errors.validation("Jawab semua pertanyaan skrining. Pilih \"Tidak tahu\" bila memang tidak diketahui.");
    // Nilai dari Lab dibaca ulang di server; hasil luar memakai isian petugas.
    const lab = s.kreatininSumber === "lab" ? toKreatinin(await kreatininLab(pasien.id)) : null;
    if (s.kreatininSumber === "lab" && !lab) throw Errors.validation("Kreatinin dari Lab tidak ditemukan. Muat ulang halaman.");
    if (s.kreatininSumber === "luar" && s.kreatinin === null) throw Errors.validation("Isi nilai kreatinin dari luar.");
    const nilaiKr = lab?.nilai ?? (s.kreatininSumber === "luar" ? s.kreatinin : null);
    const relevan = new Set<string>(tanya.map((t) => t.k));
    const isian: IsianSkrining = {
      ...s,
      asma: relevan.has("asma") ? s.asma : null,
      penyekatBeta: relevan.has("penyekatBeta") ? s.penyekatBeta : null,
      ginjal: relevan.has("ginjal") ? s.ginjal : null,
      metformin: relevan.has("metformin") ? s.metformin : null,
      tiroid: relevan.has("tiroid") ? s.tiroid : null,
      hamil: relevan.has("hamil") ? s.hamil : null,
      kreatinin: nilaiKr,
      kreatininTanggal: lab ? rsDayKey(new Date(lab.at)) : nilaiKr === null ? null : s.kreatininTanggal,
      kreatininSumber: nilaiKr === null ? null : s.kreatininSumber,
    };
    const egfr = hitungEgfr(nilaiKr, usia, gender);

    const reaksi = await dal.listReaksiPasien(pasien.id);
    const alergi = await alergiPasien(pasien.id, reaksi);
    const rekomendasi = nilaiSkrining(isian, {
      egfr,
      reaksi: reaksi.map(toRingkas),
      labelBelumRinci: alergi.filter((a) => a.kontras && (a.kontras.golongan === null || a.kontras.golongan === s.golongan)).map((a) => a.allergen),
    });
    const tingkat = tingkatTertinggi(rekomendasi);
    const syarat = syaratKeputusan(tingkat, input.keputusan);
    if (syarat.alasan && !input.alasan) throw Errors.validation("Isi alasan keputusan ini.");
    const lanjut = input.keputusan === "lanjut";
    if (lanjut && input.pencegahan.includes("premedikasi") && !input.regimen) throw Errors.validation("Pilih jadwal premedikasi.");
    // Risiko tinggi: keputusan atas nama dokter Radiologi (nama dari penugasan, bukan ketikan).
    const dokterNama = syarat.dokter || input.dokterPegawaiId
      ? await resolveValidatorNama(actor, order.radKode, { pegawaiId: input.dokterPegawaiId }, () => resolveActorNama(actor))
      : null;

    return dal.createSkrining({
      id,
      radOrderId: radId,
      kunjunganId: order.kunjunganId,
      golongan: isian.golongan,
      isian: isian as unknown as Prisma.InputJsonValue,
      egfr,
      rekomendasi: rekomendasi as unknown as Prisma.InputJsonValue,
      tingkat,
      keputusan: input.keputusan,
      pencegahan: lanjut ? input.pencegahan : [],
      regimen: lanjut && input.pencegahan.includes("premedikasi") ? input.regimen : null,
      alasan: input.alasan ?? null,
      dokterPegawaiId: dokterNama ? (input.dokterPegawaiId ?? actor.pegawaiId) : null,
      dokterNama,
      petugas: await resolveActorNama(actor),
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    });
  }

  const simpanSkrining = (radId: string, input: SkriningKontrasInput, actor: Actor, permintaanId?: string) =>
    kirim({ radId, actor, permintaanId, nama: "Skrining" }, () => buatSkrining(radId, input, actor, permintaanId), dal.findSkrining);

  /** Jam form → instan; menolak waktu di masa depan. */
  function bacaWaktu(raw: string, nama: string): Date {
    const d = parseClientDateTime(raw);
    if (!d) throw Errors.validation(`${nama} tidak valid`);
    if (d.getTime() > clock.now().getTime() + SELISIH_MENIT * 60_000) throw Errors.validation(`${nama} tidak boleh di masa depan`);
    return d;
  }

  async function buatPemberian(radId: string, input: PemberianKontrasInput, actor: Actor, id?: string) {
    const { order, pasien } = await muatUntukTulis(radId, actor);
    if (!order.verifikasiAt) throw Errors.conflict("Verifikasi identitas pasien sebelum memberi kontras.");
    const skrining = await dal.skriningTerakhir(radId);
    if (!skrining) throw Errors.conflict("Isi skrining kontras dulu.");
    if (skrining.keputusan !== "lanjut") throw Errors.conflict("Keputusan skrining bukan lanjut dengan kontras. Ubah skrining dulu.");
    const zat = zatDari(input.zat)!;
    if (zat.golongan !== skrining.golongan && zat.golongan !== "Oral") {
      throw Errors.conflict(`Skrining dibuat untuk ${LABEL_GOLONGAN[skrining.golongan as Golongan].toLowerCase()}. Buat skrining untuk golongan zat ini.`);
    }
    const isian = skrining.isian as unknown as IsianSkrining;
    const ginjalRendah = isian.ginjal === "aki" || isian.ginjal === "dialisis" || (skrining.egfr !== null && skrining.egfr < 30);
    const reaksi = await dal.listReaksiPasien(pasien.id);
    const awas = peringatanZat(input.zat, reaksi.map(toRingkas), ginjalRendah);
    if (awas?.wajibAlasan && !input.alasanZat) throw Errors.validation(`${awas.pesan} Isi alasannya bila tetap dipakai.`);
    // Reaksi alergi yang dicatat SESUDAH skrining belum ikut dinilai → keputusan lama tidak berlaku.
    if (reaksi.some((r) => r.golongan === zat.golongan && r.jenis === "Hipersensitivitas" && r.createdAt > skrining.createdAt)) {
      throw Errors.conflict("Ada reaksi yang dicatat setelah skrining. Perbarui skrining dulu.");
    }
    return dal.createPemberian({
      id,
      radOrderId: radId,
      kunjunganId: order.kunjunganId,
      golongan: zat.golongan,
      zat: input.zat,
      konsentrasi: input.konsentrasi ?? null,
      dosisMl: input.dosisMl,
      rute: input.rute,
      noBatch: input.noBatch ?? null,
      diberikanAt: bacaWaktu(input.diberikanAt, "Waktu pemberian"),
      alasanZat: awas ? (input.alasanZat ?? null) : null,
      petugas: await resolveActorNama(actor),
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    });
  }

  const catatPemberian = (radId: string, input: PemberianKontrasInput, actor: Actor, permintaanId?: string) =>
    kirim({ radId, actor, permintaanId, nama: "Catatan pemberian" }, () => buatPemberian(radId, input, actor, permintaanId), dal.kirimanPemberian);

  async function pemberianOrder(radId: string, itemId: string) {
    const p = await dal.findPemberian(itemId);
    if (!p || p.radOrderId !== radId) throw Errors.notFound("Catatan pemberian tidak ditemukan");
    return p;
  }

  async function tanpaReaksi(radId: string, itemId: string, actor: Actor): Promise<KontrasDTO> {
    await muatUntukTulis(radId, actor);
    await pemberianOrder(radId, itemId);
    const n = await dal.stampObservasi(itemId, "TidakAdaReaksi", clock.now(), await resolveActorNama(actor));
    if (n === 0) throw Errors.conflict("Hasil observasi sudah diisi. Muat ulang halaman.");
    return get(radId, actor);
  }

  async function hapusPemberian(radId: string, itemId: string, input: HapusKontrasInput, actor: Actor): Promise<KontrasDTO> {
    await muatUntukTulis(radId, actor);
    const p = await pemberianOrder(radId, itemId);
    if (!bisaHapus(p, actor)) throw Errors.forbidden("Hanya petugas yang mencatat yang bisa menghapus.");
    if (await dal.countReaksiPemberian(itemId)) throw Errors.conflict("Hapus dulu catatan reaksi dari pemberian ini.");
    await dal.hapusPemberian(itemId, { at: clock.now(), oleh: await resolveActorNama(actor), alasan: input.alasan });
    return get(radId, actor);
  }

  /** Reaksi alergi → baris alergi di kunjungan (AllergyIntolerance), membatalkan pernyataan "tidak ada alergi". */
  async function catatAlergi(
    kunjunganId: string, r: { golongan: Golongan; zat: string | null; gejala: string[]; derajat: Derajat; waktu: string | null },
    petugas: string, actor: Actor, tx: Tx,
  ): Promise<string> {
    const penulis = { pemeriksa: petugas, authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId };
    const baris = await alergiDal.createItem({
      kunjunganId,
      category: "Obat",
      allergen: zatDari(r.zat)?.nama ?? `Media kontras (${LABEL_GOLONGAN[r.golongan].toLowerCase()}, zat tidak diketahui)`,
      reactions: r.gejala.length ? r.gejala.map((x) => gejalaDari(x)?.label ?? x) : ["Tidak diketahui"],
      // Daftar alergi tidak mengenal "tidak diketahui": dicatat Sedang dan disebut di keterangan.
      severity: r.derajat === "TidakDiketahui" ? "Sedang" : r.derajat,
      status: "Dicurigai",
      keterangan: [
        "Reaksi media kontras, dicatat Radiologi",
        r.waktu && `waktu ${r.waktu}`,
        r.derajat === "TidakDiketahui" && LABEL_DERAJAT.TidakDiketahui.toLowerCase(),
      ].filter(Boolean).join("; "),
      ...penulis,
    }, tx);
    if ((await alergiDal.getHeader(kunjunganId, tx))?.nka) await alergiDal.upsertHeader(kunjunganId, { nka: false, ...penulis }, tx);
    return baris.id;
  }

  async function buatReaksi(radId: string, input: ReaksiKontrasInput, actor: Actor, id?: string) {
    const { order, pasien } = await muatUntukTulis(radId, actor);
    const pemberian = input.pemberianId ? await pemberianOrder(radId, input.pemberianId) : null;
    const zat = pemberian ? pemberian.zat : input.zat;
    const golongan = (pemberian?.golongan ?? input.golongan) as Golongan;
    if (zat && zatDari(zat)!.golongan !== golongan) throw Errors.validation("Zat tidak sesuai golongan kontras.");

    const nilai = nilaiGejala(input.gejala);
    if (pemberian && !nilai) throw Errors.validation("Pilih gejala yang terjadi.");
    if (!nilai && (!input.jenis || !input.derajat)) throw Errors.validation("Pilih gejala, atau isi jenis dan derajat reaksinya.");
    const jenis = nilai?.jenis ?? input.jenis!;
    const derajat = nilai?.derajat ?? input.derajat!;

    let mulaiAt: Date | null = null;
    let awitan: Awitan = input.awitan;
    if (pemberian) {
      if (!input.mulaiAt) throw Errors.validation("Isi waktu gejala mulai.");
      mulaiAt = bacaWaktu(input.mulaiAt, "Waktu gejala mulai");
      const menit = (mulaiAt.getTime() - pemberian.diberikanAt.getTime()) / 60_000;
      if (menit < 0) throw Errors.validation("Gejala mulai sebelum kontras diberikan. Periksa waktunya.");
      awitan = menit <= 60 ? "segera" : "lambat";
    }
    const petugas = await resolveActorNama(actor);
    return transaction(async (tx) => {
      const asesmenAlergiId = jenis === "Hipersensitivitas"
        ? await catatAlergi(order.kunjunganId, { golongan, zat, gejala: input.gejala, derajat, waktu: pemberian ? null : (input.waktuRiwayat ?? null) }, petugas, actor, tx)
        : null;
      const baris = await dal.createReaksi({
        id,
        pasienId: pasien.id,
        kunjunganId: order.kunjunganId,
        radOrderId: radId,
        pemberianId: pemberian?.id ?? null,
        golongan,
        zat,
        waktuRiwayat: pemberian ? null : (input.waktuRiwayat ?? null),
        mulaiAt,
        awitan,
        gejala: input.gejala,
        jenis,
        derajat,
        bahayaKulit: nilai?.bahayaKulit ?? false,
        penanganan: input.penanganan,
        vital: pemberian && input.vital ? input.vital : undefined,
        luaran: input.luaran,
        triptase: input.triptase,
        rujukAlergi: input.rujukAlergi,
        catatan: input.catatan ?? null,
        asesmenAlergiId,
        petugas,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx);
      if (pemberian && (await dal.stampObservasi(pemberian.id, "AdaReaksi", clock.now(), petugas, tx)) === 0) {
        throw Errors.conflict("Catatan pemberian sudah dihapus. Muat ulang halaman.");
      }
      return baris;
    });
  }

  const catatReaksi = (radId: string, input: ReaksiKontrasInput, actor: Actor, permintaanId?: string) =>
    kirim({ radId, actor, permintaanId, nama: "Catatan reaksi" }, () => buatReaksi(radId, input, actor, permintaanId), dal.kirimanReaksi);

  /** Salah catat: hapus lunak beserta baris alergi yang dibuatnya. */
  async function hapusReaksi(radId: string, itemId: string, input: HapusKontrasInput, actor: Actor): Promise<KontrasDTO> {
    const { pasien } = await muatUntukTulis(radId, actor);
    const r = await dal.findReaksi(itemId);
    if (!r || r.pasienId !== pasien.id) throw Errors.notFound("Catatan reaksi tidak ditemukan");
    if (!bisaHapus(r, actor)) throw Errors.forbidden("Hanya petugas yang mencatat yang bisa menghapus.");
    const oleh = await resolveActorNama(actor);
    await transaction(async (tx) => {
      const n = await dal.hapusReaksi(itemId, { at: clock.now(), oleh, alasan: input.alasan }, tx);
      if (n === 0) throw Errors.conflict("Catatan sudah dihapus. Muat ulang halaman.");
      if (r.asesmenAlergiId) await alergiDal.softDeleteItem(r.asesmenAlergiId, tx);
      if (r.pemberianId && (await dal.countReaksiPemberian(r.pemberianId, tx)) === 0) await dal.kosongkanObservasi(r.pemberianId, tx);
    });
    return get(radId, actor);
  }

  return { get, simpanSkrining, catatPemberian, tanpaReaksi, hapusPemberian, catatReaksi, hapusReaksi };
}

export const kontrasService = makeKontrasService();
