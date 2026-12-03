// Store data contoh E-Klaim di memori browser — meniru perilaku BFF /api/v1/eklaim/* (C-A01–C-A05, C-A13,
// C-A15 manual, C-A16, C-A18, C-A21) supaya alur tampilan bisa dicoba sebelum backend ada. Satu sumber per tab browser; muat ulang
// halaman = kembali ke data awal. Galat dilempar sebagai ApiError dengan kode & pesan yang sama
// dengan yang nanti dikirim server (C-E1), sehingga penanganan galat di UI tidak berubah.
//
// Dibuang saat backend tersedia — klien src/lib/api/eklaim/klaim.ts tinggal memanggil `api.*`.

import { ApiError } from "@/lib/api/client";
import type {
  CatatStatusBpjsInput,
  HapusKlaimInput,
  KandidatDTO,
  KandidatQuery,
  KlaimDetailDTO,
  KlaimListItemDTO,
  KlaimListQuery,
  KoneksiDTO,
  TarifRsKunci,
} from "@/lib/schemas/eklaim/klaim";
import { BULAN_WAJIB_RME, dataKlaim, tarifRs } from "./klaimBangun";
import { buatDataContoh } from "./klaimSeed";

const KODER_SESI = "Rina Kartika";

let state: { kandidat: KandidatDTO[]; klaim: KlaimDetailDTO[] } | null = null;
let nomorBaru = 300;

function data() {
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
    updatedAt: k.updatedAt,
    version: k.version,
  };
}

export function listKlaimContoh(q: KlaimListQuery = {}): KlaimListItemDTO[] {
  return data()
    .klaim.filter((k) => !q.kunjunganId || k.episode.some((e) => e.kunjunganId === q.kunjunganId))
    .filter((k) => cocokTeks(q.q, k.pasien.nama, k.pasien.noRm, k.noSep))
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
    mode: "mock",
    status: "belum_dikonfigurasi",
    versiEklaim: null,
    diperiksaAt: null,
    kunciDiubahAt: null,
    bulanWajibRme: BULAN_WAJIB_RME,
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
    koding: [],
    grouping: [],
    statusBpjsRiwayat: [],
    audit: [
      { id: `${id}-a2`, at: sekarang, method: "set_claim_data", hasil: "ok", errorNo: null, durasiMs: 286, oleh: KODER_SESI, mode: "mock" },
      { id: `${id}-a1`, at: sekarang, method: "new_claim", hasil: "ok", errorNo: null, durasiMs: 241, oleh: KODER_SESI, mode: "mock" },
    ],
    kirim: { status: "belum", kemkesAt: null, bpjsAt: null, keterangan: null },
    lastPulledAt: sekarang,
  };
  d.klaim.unshift(klaim);
  d.kandidat = d.kandidat.filter((k) => k.kunjunganId !== kunjunganId);
  return klaim;
}

function catat(k: KlaimDetailDTO, method: string, hasil: "ok" | "galat", errorNo: string | null = null) {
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

function cekVersi(k: KlaimDetailDTO, expectedVersion: number) {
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

/** Kembalikan data contoh ke keadaan awal (tombol "Atur ulang" di mode data contoh). */
export function aturUlangContoh(): void {
  state = null;
  nomorBaru = 300;
}
