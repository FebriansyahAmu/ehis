// State FE + adapter DTO tab Discharge Planning RI. Katalog & aturan klinis ada di
// lib/discharge/katalogDischarge.ts (dipakai bersama server). Pasien demo (non-UUID) → DEMO_DP.

import type { DischargeAsesmenDTO, DischargeAsesmenInput } from "@/lib/schemas/discharge/dischargeAsesmen";
import type { DischargeChecklistDTO } from "@/lib/schemas/discharge/dischargeChecklist";
import type { DischargeEdukasiDTO } from "@/lib/schemas/discharge/dischargeEdukasi";
import {
  BUTIR_MANUAL, CHECKLIST_LAMA_OTOMATIS, KESIAPAN_BELAJAR_KOSONG, LACE_KOSONG, SKRINING_KOSONG,
  TOPIK_EDUKASI, statusTopik, type Pemahaman, type StatusTopik,
} from "@/lib/discharge/katalogDischarge";

export type Asesmen = DischargeAsesmenInput;

export const PROFESI_EDUKASI = ["Perawat", "Dokter", "Apoteker", "Ahli Gizi", "Fisioterapis"] as const;
export const METODE_EDUKASI = ["Lisan", "Demonstrasi", "Leaflet", "Video"] as const;
export const PENERIMA_EDUKASI = ["Pasien", "Keluarga", "Keduanya"] as const;
export const PEMAHAMAN = ["Paham", "Perlu Ulang", "Tidak Paham"] as const satisfies readonly Pemahaman[];
export const HUBUNGAN_CAREGIVER = ["Suami", "Istri", "Anak", "Orang Tua", "Saudara", "Lainnya"] as const;
export const KEMAMPUAN_CAREGIVER = ["Mampu", "Perlu Pendampingan", "Tidak Mampu"] as const;
export const DUKUNGAN_KELUARGA = ["Ada & Mampu", "Ada tapi Terbatas", "Tidak Ada"] as const;
export const KEPATUHAN_OBAT = ["Patuh", "Kadang", "Tidak Patuh"] as const;

export const ASESMEN_KOSONG: Asesmen = {
  tanggalRencanaKRS: "", kondisiPulang: "", caregiverNama: "", caregiverHubungan: "", caregiverKemampuan: "",
  kebutuhanHomecare: false, jenisHomecare: [], kebutuhanAlatBantu: false, alatBantu: [],
  dukunganKeluarga: "", kepatuhanObatSebelumnya: "", riwayatReadmisi: "",
  skrining: { ...SKRINING_KOSONG }, tujuanPulang: "", transportasi: "", preferensi: "", layananLanjutan: [],
  kesiapanBelajar: { ...KESIAPAN_BELAJAR_KOSONG }, lace: { ...LACE_KOSONG }, catatan: "",
};

export function dtoToAsesmen(d: DischargeAsesmenDTO): Asesmen {
  const { pencatat: _p, updatedAt: _u, ...isi } = d;
  return { ...ASESMEN_KOSONG, ...isi };
}

// ── Edukasi ───────────────────────────────────────────────────────────────────

export interface SesiEdukasi {
  id: string;
  tanggal: string; // "YYYY-MM-DD"
  petugas: string;
  profesi: string;
  metode: string;
  penerima: string;
  pemahaman: Pemahaman;
  catatan: string;
  createdAt: string; // ISO
}

export interface TopikEdukasi {
  id: string;
  topik: string;
  kategori: string;
  esensial: boolean;
  sesi: SesiEdukasi[]; // terbaru dulu
}

export const dtoToSesi = (d: DischargeEdukasiDTO): SesiEdukasi => ({
  id: d.id, tanggal: d.tanggal, petugas: d.petugas, profesi: d.profesi, metode: d.metode,
  penerima: d.penerima, pemahaman: d.pemahaman as Pemahaman, catatan: d.catatan, createdAt: d.createdAt,
});

const urutSesi = (a: SesiEdukasi, b: SesiEdukasi) =>
  b.tanggal.localeCompare(a.tanggal) || b.createdAt.localeCompare(a.createdAt);

export function topikKosong(): TopikEdukasi[] {
  return TOPIK_EDUKASI.map((t) => ({ ...t, sesi: [] }));
}

/** Kelompokkan sesi per topik di atas katalog; topik tak dikenal (snapshot lama) tetap ditampilkan. */
function susunTopik(meta: Map<string, { topik: string; kategori: string }>, byTopik: Map<string, SesiEdukasi[]>): TopikEdukasi[] {
  const out = topikKosong();
  const idx = new Map(out.map((t) => [t.id, t]));
  for (const [topikId, sesi] of byTopik) {
    let t = idx.get(topikId);
    if (!t) {
      const m = meta.get(topikId);
      t = { id: topikId, topik: m?.topik ?? topikId, kategori: m?.kategori ?? "Lainnya", esensial: false, sesi: [] };
      idx.set(topikId, t);
      out.push(t);
    }
    t.sesi = [...sesi].sort(urutSesi);
  }
  return out;
}

export function dtoToTopik(rows: DischargeEdukasiDTO[]): TopikEdukasi[] {
  const byTopik = new Map<string, SesiEdukasi[]>();
  const meta = new Map<string, { topik: string; kategori: string }>();
  for (const r of rows) {
    meta.set(r.topikId, { topik: r.topik, kategori: r.kategori });
    byTopik.set(r.topikId, [...(byTopik.get(r.topikId) ?? []), dtoToSesi(r)]);
  }
  return susunTopik(meta, byTopik);
}

export const statusDariTopik = (t: TopikEdukasi): StatusTopik => statusTopik(t.sesi[0]?.pemahaman ?? null);

// ── Kesiapan pulang (butir manual) ───────────────────────────────────────────

export interface ButirManualState { confirmed: boolean; catatan: string }

export interface Checklist {
  manual: Record<string, ButirManualState>;
  /** Butir snapshot lama yang tidak ada lagi di katalog — tetap ditampilkan agar tidak hilang. */
  ekstra: { id: string; label: string; sublabel: string; confirmed: boolean; catatan: string }[];
  catatanKhusus: string;
  pencatat: string;
  updatedAt: string;
}

export function checklistKosong(): Checklist {
  return {
    manual: Object.fromEntries(BUTIR_MANUAL.map((b) => [b.id, { confirmed: false, catatan: "" }])),
    ekstra: [], catatanKhusus: "", pencatat: "", updatedAt: "",
  };
}

export function dtoToChecklist(d: DischargeChecklistDTO): Checklist {
  const c = checklistKosong();
  for (const it of d.items) {
    if (it.id.startsWith("auto-") || CHECKLIST_LAMA_OTOMATIS.has(it.id)) continue; // dibaca ulang dari RME
    if (c.manual[it.id]) c.manual[it.id] = { confirmed: it.confirmed, catatan: it.catatan };
    else c.ekstra.push({ id: it.id, label: it.label, sublabel: it.sublabel, confirmed: it.confirmed, catatan: it.catatan });
  }
  return { ...c, catatanKhusus: d.catatanKhusus, pencatat: d.pencatat, updatedAt: d.updatedAt };
}

// ── Demo (pasien non-UUID) ────────────────────────────────────────────────────

export interface DemoDP {
  asesmen: Asesmen;
  topik: TopikEdukasi[];
  checklist: Checklist;
  masukAt: string;
}

function demoSesi(id: string, tanggal: string, petugas: string, profesi: string, metode: string, penerima: string, pemahaman: Pemahaman, catatan: string): SesiEdukasi {
  return { id, tanggal, petugas, profesi, metode, penerima, pemahaman, catatan, createdAt: `${tanggal}T09:00:00.000Z` };
}

export function demoDP(noRM: string): DemoDP | null {
  if (noRM !== "RM-2025-003") return null;
  const topik = topikKosong();
  const isi = (id: string, sesi: SesiEdukasi[]) => { const t = topik.find((x) => x.id === id); if (t) t.sesi = sesi.sort(urutSesi); };
  isi("edu-01", [
    demoSesi("d1", "2026-05-05", "dr. Budi Santoso Sp.JP", "Dokter", "Lisan", "Pasien", "Perlu Ulang", "Pasien masih sesak, pemahaman terbatas."),
    demoSesi("d2", "2026-05-09", "dr. Budi Santoso Sp.JP", "Dokter", "Lisan", "Keduanya", "Paham", "Pasien & anak mampu menjelaskan ulang rencana asuhan."),
  ]);
  isi("edu-02", [demoSesi("d3", "2026-05-10", "Ns. Dewi Rahayu, S.Kep", "Perawat", "Leaflet", "Keduanya", "Paham", "Sesak mendadak, BB naik > 2 kg/3 hari, kaki bengkak.")]);
  isi("edu-03", [demoSesi("d4", "2026-05-07", "apt. Rina Sari, S.Farm", "Apoteker", "Demonstrasi", "Keduanya", "Paham", "Bisoprolol, candesartan, furosemid, spironolakton.")]);
  isi("edu-06", [demoSesi("d5", "2026-05-08", "Anisa Putri, S.Gz", "Ahli Gizi", "Leaflet", "Keduanya", "Paham", "Restriksi cairan 1.500 ml/hari, timbang pagi.")]);
  isi("edu-07", [demoSesi("d6", "2026-05-10", "Bambang Setiawan, AMF", "Fisioterapis", "Demonstrasi", "Pasien", "Perlu Ulang", "Rehabilitasi jantung fase I.")]);
  const checklist = checklistKosong();
  checklist.manual["ck-05"] = { confirmed: true, catatan: "Dijemput anak, mobil pribadi" };
  return {
    masukAt: "2026-05-04T08:00:00.000Z",
    topik,
    checklist,
    asesmen: {
      ...ASESMEN_KOSONG,
      tanggalRencanaKRS: "2026-05-12",
      caregiverNama: "Budi Fauzi", caregiverHubungan: "Anak", caregiverKemampuan: "Mampu",
      kebutuhanAlatBantu: true, alatBantu: ["Tensimeter", "Oksimeter"],
      dukunganKeluarga: "Ada & Mampu", kepatuhanObatSebelumnya: "Kadang",
      skrining: { usia: true, mobilitas: false, perawatanLanjutan: true, bantuanAdl: false, rawatUlang: false, tinggalSendiri: false },
      tujuanPulang: "rumah", transportasi: "keluarga",
      preferensi: "Ingin bisa kembali beraktivitas ringan di rumah dan menghadiri pernikahan cucu bulan depan.",
      layananLanjutan: ["Kontrol poliklinik", "Rehabilitasi medik (KFR)", "Rujuk balik FKTP / PRB"],
      kesiapanBelajar: { pendidikan: "menengah", bahasa: "Bahasa Indonesia", penerjemah: false, hambatan: ["Pendengaran"], kesediaan: "bersedia", nilai: "" },
      lace: { darurat: true, komorbid: ["gagalJantung", "dmTanpaKomplikasi"], kunjunganIgd: 1 },
      catatan: "Rumah 1 lantai. Anak (Budi Fauzi) tinggal serumah dan siap merawat.",
    },
  };
}
