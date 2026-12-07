// Store data contoh E-Klaim di memori browser — meniru perilaku BFF /api/v1/eklaim/* (C-A01–C-A08, C-A13,
// C-A15 manual, C-A16, C-A18, C-A19, C-A21; INA-CBG C-A09–C-A11 di storeInacbgContoh) supaya alur tampilan bisa dicoba sebelum backend ada. Satu sumber per tab browser; muat ulang
// halaman = kembali ke data awal. Galat dilempar sebagai ApiError dengan kode & pesan yang sama
// dengan yang nanti dikirim server (C-E1), sehingga penanganan galat di UI tidak berubah.
//
// Dibuang saat backend tersedia — klien src/lib/api/eklaim/klaim.ts tinggal memanggil `api.*`.

import { ApiError } from "@/lib/api/client";
import type {
  CatatStatusBpjsInput,
  GroupingInput,
  GroupingRunDTO,
  HapusKlaimInput,
  KandidatDTO,
  KandidatQuery,
  KlaimDetailDTO,
  KlaimListItemDTO,
  KlaimListQuery,
  KlaimTahap,
  KodeKodingInput,
  KodingItemDTO,
  KoneksiDTO,
  ReferensiKodeDTO,
  ReferensiQuery,
  SimpanKodingInput,
  TarifRsKunci,
  VersiInput,
} from "@/lib/schemas/eklaim/klaim";
import { grouperIdrgContoh } from "./grouperContoh";
import { BULAN_WAJIB_RME, dataKlaim, tarifRs } from "./klaimBangun";
import { buatDataContoh } from "./klaimSeed";
import { KLINIS_KANDIDAT, klinisDari } from "./klinisContoh";
import { cariReferensiContoh, referensiKode } from "./referensiKodeContoh";

/** Akun login simulasi (koder). */
export const KODER_SESI = "Rina Kartika";

let state: { kandidat: KandidatDTO[]; klaim: KlaimDetailDTO[] } | null = null;
let nomorBaru = 300;
let nomorItem = 0;
/** Nomor urut id baris koding / run grouping baru (dipakai juga store INA-CBG). */
export const nomorItemBaru = () => ++nomorItem;

export function data() {
  state ??= buatDataContoh();
  return state;
}

const cocokTeks = (q: string | undefined, ...nilai: (string | null | undefined)[]) => {
  const t = q?.trim().toLowerCase();
  if (!t) return true;
  return nilai.some((v) => v?.toLowerCase().includes(t));
};

// ── Baca ────────────────────────────────────────────────────

export function listKandidatContoh(q: KandidatQuery = {}): KandidatDTO[] {
  return data()
    .kandidat.filter((k) => !q.kunjunganId || k.episode.some((e) => e.kunjunganId === q.kunjunganId))
    .filter((k) => cocokTeks(q.q, k.pasien.nama, k.pasien.noRm, k.noSep))
    .filter((k) => !q.jenisRawat || q.jenisRawat === "semua" || k.jenisRawat === q.jenisRawat)
    .filter((k) => !q.kesiapan || q.kesiapan === "semua" || (q.kesiapan === "siap") === k.kesiapan.bisaDibuat)
    .filter((k) => !q.bulan || !!q.kunjunganId || k.tenggat.bulanLayanan === q.bulan)
    .sort((a, b) => a.tenggat.batasAjuan.localeCompare(b.tenggat.batasAjuan) || (a.pulangAt ?? "").localeCompare(b.pulangAt ?? ""));
}

export function ringkasKlaim(k: KlaimDetailDTO): KlaimListItemDTO {
  return {
    id: k.id,
    noSep: k.noSep,
    kunjunganId: k.kunjunganId,
    pasien: k.pasien,
    jenisRawat: k.jenisRawat,
    masukAt: k.masukAt,
    pulangAt: k.pulangAt,
    dpjp: k.dpjp,
    tahap: k.tahap,
    statusBpjs: k.statusBpjs,
    basi: k.basi,
    idrg: k.idrg,
    inacbg: k.inacbg,
    tarifRsBruto: k.tarifRsBruto,
    galat: k.galat,
    tenggat: k.tenggat,
    koder: k.koder,
    kirim: k.kirim,
    updatedAt: k.updatedAt,
    version: k.version,
  };
}

export function listKlaimContoh(q: KlaimListQuery = {}): KlaimListItemDTO[] {
  return data()
    .klaim.filter((k) => !q.kunjunganId || k.episode.some((e) => e.kunjunganId === q.kunjunganId))
    .filter((k) => cocokTeks(q.q, k.pasien.nama, k.pasien.noRm, k.noSep))
    .filter((k) => !q.bulan || !!q.kunjunganId || k.tenggat.bulanLayanan === q.bulan)
    .map(ringkasKlaim)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getKlaimContoh(id: string): KlaimDetailDTO {
  const k = data().klaim.find((x) => x.id === id);
  if (!k) throw new ApiError("NOT_FOUND", "Klaim tidak ditemukan", 404);
  return k;
}

export function getKoneksiContoh(): KoneksiDTO {
  return {
    sumber: "contoh",
    mode: "mock",
    status: "belum_dikonfigurasi",
    versiEklaim: null,
    diperiksaAt: null,
    kunciDiubahAt: null,
    bulanWajibRme: BULAN_WAJIB_RME,
    kodeTarifAda: true,
  };
}

// ── Tulis ───────────────────────────────────────────────────

/** Sebaran tarif RS contoh per kategori — klaim baru dari kandidat (invoice Final). */
function sebarTarif(total: number, ri: boolean): Partial<Record<TarifRsKunci, number>> {
  const porsi: Partial<Record<TarifRsKunci, number>> = ri
    ? { prosedur_non_bedah: 0.12, tenaga_ahli: 0.14, keperawatan: 0.08, radiologi: 0.05, laboratorium: 0.1, kamar: 0.22, obat: 0.21, bmhp: 0.08 }
    : { konsultasi: 0.4, laboratorium: 0.25, obat: 0.35 };
  const hasil: Partial<Record<TarifRsKunci, number>> = {};
  let sisa = total;
  const kunci = Object.keys(porsi) as TarifRsKunci[];
  kunci.forEach((k, i) => {
    const nilai = i === kunci.length - 1 ? sisa : Math.round((total * (porsi[k] ?? 0)) / 1000) * 1000;
    hasil[k] = nilai;
    sisa -= nilai;
  });
  return hasil;
}

/** C-A03 — buat klaim dari kandidat (new_claim → set_claim_data). */
export function buatKlaimContoh(kunjunganId: string): KlaimDetailDTO {
  const d = data();
  const sudah = d.klaim.find((k) => k.episode.some((e) => e.kunjunganId === kunjunganId));
  if (sudah) throw new ApiError("CONFLICT", `SEP ${sudah.noSep} sudah punya klaim (E2003)`, 409, { klaimId: sudah.id });
  const kand = d.kandidat.find((k) => k.kunjunganId === kunjunganId);
  if (!kand) throw new ApiError("NOT_FOUND", "Kunjungan tidak ada di daftar belum diklaim", 404);
  const kurang = kand.kesiapan.syarat.filter((s) => s.menghalangi === "buat_klaim" && s.status !== "lolos");
  if (kurang.length > 0) {
    throw new ApiError("VALIDATION_ERROR", `Belum bisa dibuat: ${kurang.map((s) => s.keterangan.toLowerCase()).join("; ")}`, 422);
  }

  const sekarang = new Date().toISOString();
  const id = `kl-${++nomorBaru}`;
  const ri = kand.jenisRawat === "RI";
  const dariIgd = kand.episode.some((e) => e.unit === "IGD");
  const tr = tarifRs(sebarTarif(kand.tarifRsBruto, ri));
  const kodeTb = [...new Set((KLINIS_KANDIDAT[kand.kunjunganId]?.dx ?? []).map(([kode]) => kode).filter((kode) => /^A1[5-9]/.test(kode)))];
  const klaim: KlaimDetailDTO = {
    id,
    noSep: kand.noSep,
    kunjunganId: kand.kunjunganId,
    pasien: kand.pasien,
    jenisRawat: kand.jenisRawat,
    masukAt: kand.masukAt,
    pulangAt: kand.pulangAt,
    dpjp: kand.dpjp,
    tahap: "Draft",
    statusBpjs: null,
    basi: { ya: false, alasan: null },
    idrg: null,
    inacbg: null,
    tarifRsBruto: tr.totalBruto,
    galat: null,
    tenggat: kand.tenggat,
    koder: KODER_SESI,
    updatedAt: sekarang,
    version: 1,
    episode: kand.episode,
    kelasHak: kand.kelasHak,
    kesiapan: kand.kesiapan,
    dataKlaim: dataKlaim({
      jenisRawat: kand.jenisRawat,
      kelasHak: kand.kelasHak,
      masukAt: kand.masukAt,
      pulangAt: kand.pulangAt,
      dpjp: kand.dpjp,
      noSep: kand.noSep,
      noKartuMasked: kand.pasien.noKartuMasked,
      koder: KODER_SESI,
      caraMasuk: dariIgd
        ? { kode: "emd", label: "Dari IGD", sumber: ri ? "Admisi rawat inap dari IGD (SPRI)" : "Kunjungan IGD" }
        : { kode: "gp", label: "Rujukan FKTP", sumber: "Rujukan masuk asal FKTP" },
      discharge: { kode: "1", label: "Atas persetujuan dokter", sumber: "Disposisi · Pulang" },
      tensi: [120, 80],
    }),
    tarifRs: tr,
    klinis: klinisDari(id, kand.episode, kand.dpjp, KLINIS_KANDIDAT[kand.kunjunganId] ?? { dx: [], px: [] }),
    koding: [],
    grouping: [],
    statusBpjsRiwayat: [],
    audit: [
      { id: `${id}-a2`, at: sekarang, method: "set_claim_data", hasil: "ok", errorNo: null, durasiMs: 286, oleh: KODER_SESI, mode: "mock" },
      { id: `${id}-a1`, at: sekarang, method: "new_claim", hasil: "ok", errorNo: null, durasiMs: 241, oleh: KODER_SESI, mode: "mock" },
    ],
    kirim: { status: "belum", kemkesAt: null, bpjsAt: null, keterangan: null },
    sitb: {
      berlaku: kodeTb.length > 0 || kand.kesiapan.syarat.some((s) => s.kode === "sitb" && s.status !== "tidak_berlaku"),
      kodeTb,
      nomor: null,
      validAt: null,
      validOleh: null,
    },
    lastPulledAt: sekarang,
  };
  d.klaim.unshift(klaim);
  d.kandidat = d.kandidat.filter((k) => k.kunjunganId !== kunjunganId);
  return klaim;
}

export function catat(k: KlaimDetailDTO, method: string, hasil: "ok" | "galat", errorNo: string | null = null) {
  const at = new Date().toISOString();
  k.audit.unshift({ id: `${k.id}-a${k.audit.length + 1}`, at, method, hasil, errorNo, durasiMs: 250 + Math.round(Math.random() * 200), oleh: KODER_SESI, mode: "mock" });
  return at;
}

/** C-A05 — kirim ulang data klaim dari sumber EHIS terkini (set_claim_data). */
export function kirimUlangDataContoh(id: string, expectedVersion: number): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  if (k.version !== expectedVersion) throw new ApiError("CONFLICT", "Klaim berubah sejak dibuka — muat ulang dulu", 409);
  if (k.tahap === "Final" || k.tahap === "Terkirim") {
    throw new ApiError("CONFLICT", "Klaim sudah final (E2009) — buka final klaim dulu untuk mengubah data", 409);
  }
  const nikKoder = k.kesiapan.syarat.find((s) => s.kode === "nik_koder");
  if (nikKoder && nikKoder.status !== "lolos") {
    const at = catat(k, "set_claim_data", "galat", "E2006");
    k.galat = { kode: "E2006", pesan: "NIK koder tidak terdaftar di E-Klaim", kelas: "data", method: "set_claim_data", at };
    k.updatedAt = at;
    k.version += 1;
    throw new ApiError("E2006", "NIK koder tidak terdaftar di E-Klaim — daftarkan NIK di aplikasi E-Klaim (Setup → Pengguna)", 422);
  }
  const at = catat(k, "set_claim_data", "ok");
  k.basi = { ya: false, alasan: null };
  if (k.galat?.method === "set_claim_data") k.galat = null;
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** C-A16 — sinkron dari E-Klaim (get_claim_data). Data contoh tidak pernah disunting di luar EHIS. */
export function tarikKlaimContoh(id: string): { klaim: KlaimDetailDTO; berubah: boolean } {
  const k = getKlaimContoh(id);
  const at = catat(k, "get_claim_data", "ok");
  k.lastPulledAt = at;
  return { klaim: k, berubah: false };
}

export function cekVersi(k: KlaimDetailDTO, expectedVersion: number) {
  if (k.version !== expectedVersion) throw new ApiError("CONFLICT", "Klaim berubah sejak daftar dimuat — muat ulang dulu", 409);
}

/** C-A13 — kirim individual (send_claim_individual): Final → Terkirim, status BPJS mulai "Belum diverifikasi". */
export function kirimKlaimContoh(id: string, expectedVersion: number): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, expectedVersion);
  if (k.tahap === "Terkirim") throw new ApiError("CONFLICT", "Klaim sudah terkirim ke pusat data", 409);
  if (k.tahap !== "Final") throw new ApiError("CONFLICT", "Klaim belum final — selesaikan final klaim dulu", 409);
  const at = catat(k, "send_claim_individual", "ok");
  k.tahap = "Terkirim";
  k.statusBpjs = "BelumDiverifikasi";
  k.kirim = { status: "terkirim", kemkesAt: at, bpjsAt: at, keterangan: null };
  k.statusBpjsRiwayat.push({ status: "BelumDiverifikasi", keterangan: "Terkirim ke pusat data", sumber: "ws", tanggal: at, oleh: null });
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** C-A15 (manual) — catat hasil verifikasi BPJS; riwayat append-only. */
export function catatStatusBpjsContoh(id: string, input: CatatStatusBpjsInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (k.tahap !== "Terkirim") throw new ApiError("CONFLICT", "Status BPJS baru bisa dicatat sesudah klaim terkirim", 409);
  const keterangan = input.keterangan?.trim() || null;
  if (!keterangan && (input.status === "Pending" || input.status === "TidakLayak" || input.status === "Dispute")) {
    throw new ApiError("VALIDATION_ERROR", "Catatan verifikator wajib diisi untuk status ini", 422);
  }
  const at = new Date().toISOString();
  k.statusBpjs = input.status;
  k.statusBpjsRiwayat.push({ status: input.status, keterangan, sumber: "manual", tanggal: at, oleh: KODER_SESI });
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** C-A18 — hapus klaim belum diproses (delete_claim); kunjungannya kembali ke daftar belum diklaim. */
export function hapusKlaimContoh(id: string, input: HapusKlaimInput): void {
  const d = data();
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (!input.alasan.trim()) throw new ApiError("VALIDATION_ERROR", "Alasan hapus wajib diisi", 422);
  if (k.tahap !== "Draft" || k.idrg) {
    throw new ApiError("CONFLICT", "Klaim sudah di-grouping — hanya klaim yang belum diproses yang bisa dihapus", 409);
  }
  const kandidat: KandidatDTO = {
    kunjunganId: k.kunjunganId,
    noSep: k.noSep,
    pasien: k.pasien,
    jenisRawat: k.jenisRawat,
    episode: k.episode,
    masukAt: k.masukAt,
    pulangAt: k.pulangAt,
    dpjp: k.dpjp,
    kelasHak: k.kelasHak,
    tarifRsBruto: k.tarifRsBruto,
    kesiapan: k.kesiapan,
    tenggat: k.tenggat,
  };
  d.klaim = d.klaim.filter((x) => x.id !== id);
  d.kandidat.push(kandidat);
}

// ── Koding & grouping iDRG (C-A06/C-A07/C-A08/C-A19) ───────

const BISA_KODING_IDRG: readonly KlaimTahap[] = ["Draft", "IdrgGrouped"];
const BISA_REEDIT_IDRG: readonly KlaimTahap[] = ["IdrgFinal", "InacbgKoding", "InacbgGrouped", "InacbgFinal"];

/** C-A19 — cari kode (C-M28/C-M29; di server dicache 24 jam). */
export function cariReferensiKodeContoh(q: ReferensiQuery): ReferensiKodeDTO[] {
  return cariReferensiContoh(q);
}

const tandaKoding = (items: Pick<KodingItemDTO, "jenis" | "kode" | "jumlah">[]) => items.map((i) => `${i.jenis}:${i.kode}+${i.jumlah}`).join("#");

const kodingIdrg = (k: KlaimDetailDTO, jenis: "dx" | "px") =>
  k.koding.filter((i) => i.sistem === "idrg" && i.jenis === jenis).sort((a, b) => a.urutan - b.urutan);

function tolakTahapIdrg(k: KlaimDetailDTO): never {
  if (k.tahap === "Final" || k.tahap === "Terkirim") {
    throw new ApiError("E2009", "Klaim sudah final — buka final klaim dulu untuk mengubah koding", 409);
  }
  throw new ApiError("E2009", "iDRG sudah final — re-edit iDRG dulu untuk mengubah koding atau grouping", 409);
}

/** C-A06 — simpan koding iDRG (idrg_diagnosa_set + idrg_procedure_set). Koding berubah → hasil grouping gugur. */
export function simpanKodingIdrgContoh(id: string, input: SimpanKodingInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (!BISA_KODING_IDRG.includes(k.tahap)) tolakTahapIdrg(k);

  const periksa = (jenis: "dx" | "px", daftar: KodeKodingInput[]) =>
    daftar.map((d) => {
      const ref = referensiKode(jenis, d.kode);
      if (!ref) throw new ApiError("VALIDATION_ERROR", `Kode ${d.kode} tidak ada di ${jenis === "dx" ? "ICD-10-IM" : "ICD-9-CM-IM"}`, 422);
      const jumlah = jenis === "dx" ? 1 : Math.trunc(d.jumlah);
      if (!(jumlah >= 1 && jumlah <= 99)) throw new ApiError("VALIDATION_ERROR", `Jumlah prosedur ${d.kode} harus 1–99`, 422);
      return { ref, jumlah, sumberKlinis: d.sumberKlinis };
    });
  const dx = periksa("dx", input.diagnosa);
  const px = periksa("px", input.prosedur);
  const ganda = dx.find((d, i) => dx.findIndex((x) => x.ref.kode === d.ref.kode) !== i);
  if (ganda) throw new ApiError("VALIDATION_ERROR", `Diagnosa ${ganda.ref.kode} tercatat dua kali`, 422);

  const at = new Date().toISOString();
  const lama = [...kodingIdrg(k, "dx"), ...kodingIdrg(k, "px")];
  const baris = (jenis: "dx" | "px", daftar: typeof dx): KodingItemDTO[] =>
    daftar.map((d, i) => {
      const kembar = daftar.filter((x) => x.ref.kode === d.ref.kode);
      return {
        id: `${k.id}-idrg-${jenis}-n${++nomorItem}`,
        sistem: "idrg",
        jenis,
        urutan: i + 1,
        kode: d.ref.kode,
        deskripsi: d.ref.deskripsi,
        jumlah: d.jumlah,
        grupSetting: kembar.length > 1 ? daftar.slice(0, i + 1).filter((x) => x.ref.kode === d.ref.kode).length : null,
        imTidakBerlaku: !d.ref.berlakuInacbg,
        sumberKlinis: d.sumberKlinis,
        oleh: lama.find((l) => l.jenis === jenis && l.kode === d.ref.kode)?.oleh ?? KODER_SESI,
        at: lama.find((l) => l.jenis === jenis && l.kode === d.ref.kode)?.at ?? at,
      };
    });
  const baru = [...baris("dx", dx), ...baris("px", px)];
  const berubah = tandaKoding(lama) !== tandaKoding(baru);

  k.koding = [...k.koding.filter((i) => i.sistem !== "idrg"), ...baru];
  catat(k, "idrg_diagnosa_set", "ok");
  catat(k, "idrg_procedure_set", "ok");
  if (berubah && k.tahap === "IdrgGrouped") {
    k.tahap = "Draft";
    k.idrg = null;
  }
  k.koder = KODER_SESI;
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** Run stage 1 terakhir iDRG (dasar stage 2). */
const stage1Terakhir = (k: KlaimDetailDTO) => k.grouping.filter((r) => r.sistem === "idrg" && r.stage === 1).at(-1) ?? null;

/** Opsi top-up stage 1 belum diputuskan (belum ada stage 2 sesudahnya). */
export function topupMenunggu(k: KlaimDetailDTO): boolean {
  const runs = k.grouping.filter((r) => r.sistem === "idrg");
  const akhir = runs.at(-1);
  return k.idrg !== null && akhir?.stage === 1 && akhir.opsi.length > 0;
}

/** C-A07 — grouping iDRG stage 1 (grouper) / stage 2 (pilih top-up; kosong = tolak semua). */
export function groupingIdrgContoh(id: string, input: GroupingInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (input.sistem !== "idrg") throw new ApiError("CONFLICT", "Grouping INA-CBG dilayani storeInacbgContoh", 409);
  if (!BISA_KODING_IDRG.includes(k.tahap)) tolakTahapIdrg(k);
  const dx = kodingIdrg(k, "dx");
  const px = kodingIdrg(k, "px");
  if (dx.length === 0) throw new ApiError("E2017", "Belum ada diagnosa iDRG — simpan koding dulu sebelum grouping", 422);
  const at = new Date().toISOString();

  if (input.stage === 1) {
    const h = grouperIdrgContoh({
      dx: dx.map((i) => i.kode),
      px: px.map((i) => i.kode),
      gender: k.pasien.gender,
      umurTahun: k.pasien.umurTahun,
      jenisRawat: k.jenisRawat,
    });
    const run: GroupingRunDTO = {
      id: `${k.id}-idrg-run-${++nomorItem}`,
      sistem: "idrg",
      stage: 1,
      ...h,
      pilihan: [],
      logicVersion: "iDRG 1.3",
      oleh: KODER_SESI,
      at,
    };
    k.grouping.push(run);
    catat(k, "grouper · idrg · stage 1", "ok");
    k.tahap = "IdrgGrouped";
    k.idrg = { sistem: "idrg", kode: h.kode, deskripsi: h.deskripsi, tarif: h.tarif, final: false, valid: h.valid };
    if (!h.valid) {
      k.galat = { kode: h.kode, pesan: `Hasil iDRG tidak bisa di-grouping: ${h.deskripsi.replace(/^Ungroupable — /, "")}`, kelas: "grouping", method: "grouper · idrg · stage 1", at };
    } else if (k.galat?.kelas === "grouping") {
      k.galat = null;
    }
  } else {
    const s1 = stage1Terakhir(k);
    if (!k.idrg || !s1 || s1.opsi.length === 0) {
      throw new ApiError("CONFLICT", "Tidak ada opsi top-up untuk dipilih — jalankan grouping stage 1 dulu", 409);
    }
    const asing = input.pilihan.find((p) => !s1.opsi.some((o) => o.kode === p));
    if (asing) throw new ApiError("VALIDATION_ERROR", `Top-up ${asing} tidak ada di opsi hasil grouping`, 422);
    const tambah = s1.opsi.filter((o) => input.pilihan.includes(o.kode)).reduce((a, o) => a + o.tarif, 0);
    k.grouping.push({ ...s1, id: `${k.id}-idrg-run-${++nomorItem}`, stage: 2, pilihan: [...input.pilihan], tarif: s1.tarif + tambah, oleh: KODER_SESI, at });
    catat(k, "grouper · idrg · stage 2", "ok");
    k.idrg = { ...k.idrg, tarif: s1.tarif + tambah };
  }
  k.koder = KODER_SESI;
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** C-A08 — final iDRG (idrg_grouper_final). */
export function finalIdrgContoh(id: string, input: VersiInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (k.tahap !== "IdrgGrouped" || !k.idrg) {
    if (BISA_REEDIT_IDRG.includes(k.tahap) || k.tahap === "Final" || k.tahap === "Terkirim") throw new ApiError("E2009", "iDRG sudah final", 409);
    throw new ApiError("E2017", "Klaim belum di-grouping iDRG", 422);
  }
  if (!k.idrg.valid) throw new ApiError("E2063", "Hasil iDRG tidak bisa di-grouping (36…) — perbaiki koding lalu grouping ulang", 422);
  if (topupMenunggu(k)) throw new ApiError("VALIDATION_ERROR", "Putuskan opsi top-up dulu (pilih atau tolak semua)", 422);
  if (k.basi.ya) throw new ApiError("CONFLICT", "Data EHIS berubah sesudah data klaim dikirim — kirim ulang data klaim dulu", 409);
  const at = catat(k, "idrg_grouper_final", "ok");
  k.tahap = "IdrgFinal";
  k.idrg = { ...k.idrg, final: true };
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** C-A08 — re-edit iDRG (idrg_grouper_reedit). Hasil INA-CBG yang sudah ada ikut gugur. */
export function reeditIdrgContoh(id: string, input: VersiInput): KlaimDetailDTO {
  const k = getKlaimContoh(id);
  cekVersi(k, input.expectedVersion);
  if (k.tahap === "Final" || k.tahap === "Terkirim") {
    throw new ApiError("E2039", "Klaim sudah final — buka final klaim dulu sebelum re-edit iDRG", 409);
  }
  if (!BISA_REEDIT_IDRG.includes(k.tahap) || !k.idrg) throw new ApiError("CONFLICT", "iDRG belum final", 409);
  const at = catat(k, "idrg_grouper_reedit", "ok");
  k.koding = k.koding.filter((i) => i.sistem !== "inacbg");
  k.inacbg = null;
  if (k.galat?.kelas === "koding_inacbg") k.galat = null;
  k.tahap = "IdrgGrouped";
  k.idrg = { ...k.idrg, final: false };
  k.updatedAt = at;
  k.version += 1;
  return k;
}

/** Kembalikan data contoh ke keadaan awal (tombol "Atur ulang" di mode data contoh). */
export function aturUlangContoh(): void {
  state = null;
  nomorBaru = 300;
}
