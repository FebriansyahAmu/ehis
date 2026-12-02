// Validasi per langkah + ringkasan langsung dialog "Daftarkan kunjungan".
// Galat dihitung saat render sesudah menekan Lanjut (tidak per ketikan); fokus ke isian salah pertama.

import type { BpjsData } from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import { optOf } from "@/components/registration/kunjungan/Tabs/penjamin/penjaminConfig";
import { fmtTanggalPanjang } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanWaktu";
import {
  RIKELAS_LABEL, triaseLabel,
  type KelasDecision, type KunjunganForm, type LangkahDaftar, type PenjaminForm, type RujukanPick,
} from "./config";

export type MedanKunjungan = "jam" | "poli" | "ruangan";
export type GalatKunjungan = Partial<Record<MedanKunjungan, string>>;
export const URUTAN_KUNJUNGAN: readonly MedanKunjungan[] = ["jam", "poli", "ruangan"];

export function validasiKunjungan(f: KunjunganForm): GalatKunjungan {
  const g: GalatKunjungan = {};
  if (!f.jam) g.jam = "Isi jam kedatangan (24 jam, mis. 08:30).";
  if (f.unit === "Rawat Jalan" && !f.poli.trim()) g.poli = "Pilih poli tujuan.";
  if (f.unit === "Rawat Inap" && !f.ruanganId) g.ruangan = "Pilih ruangan rawat inap.";
  return g;
}

export type MedanPenjamin = "peserta" | "asuransi";
export type GalatPenjamin = Partial<Record<MedanPenjamin, string>>;

export function validasiPenjamin(p: PenjaminForm, peserta: BpjsData | null): GalatPenjamin {
  const g: GalatPenjamin = {};
  if (p.jenis === "bpjs-jkn" && !peserta) g.peserta = "Cek kepesertaan JKN dulu — status peserta & hak kelas diambil dari hasilnya.";
  if (p.jenis === "asuransi" && !p.nama.trim()) g.asuransi = "Isi nama asuransi.";
  return g;
}

export const rujukanLengkap = (r: RujukanPick) => r.noRujukan.length > 0 && r.diagnosa !== null;

export function validasiKelas(perlu: boolean, k: KelasDecision | null): string | undefined {
  if (!perlu) return undefined;
  if (!k) return "Tentukan status kelas: titipan atau beda kelas disengaja.";
  if (k.titipan && !k.alasan?.trim()) return "Isi alasan titipan.";
  return undefined;
}

// ── Ringkasan langsung (kolom kanan) ──

export type StatusBaris = "ok" | "opsional" | "perlu";

export interface BarisRingkas {
  label: string;
  nilai: string;
  status: StatusBaris;
  langkah: LangkahDaftar;
}

export function ringkasDaftar(ctx: {
  form: KunjunganForm;
  penjamin: PenjaminForm;
  peserta: BpjsData | null;
  rujukan: RujukanPick;
  perluRujukan: boolean;
  bpjs: boolean;
  terbitSep: boolean;
}): BarisRingkas[] {
  const { form: f, penjamin: p, peserta, rujukan, perluRujukan, bpjs, terbitSep } = ctx;
  const rows: BarisRingkas[] = [];
  const tri = f.unit === "IGD" && f.triase ? ` · ${triaseLabel(f.triase)}` : "";

  rows.push({ label: "Unit", nilai: `${f.unit}${tri}`, status: "ok", langkah: "kunjungan" });
  rows.push({
    label: "Waktu",
    nilai: f.jam ? `${fmtTanggalPanjang(f.tanggal)}, ${f.jam}` : "Jam belum diisi",
    status: f.jam ? "ok" : "perlu",
    langkah: "kunjungan",
  });

  if (f.unit === "Rawat Jalan") {
    rows.push({ label: "Poli", nilai: f.poli || "Belum dipilih", status: f.poli ? "ok" : "perlu", langkah: "kunjungan" });
  } else if (f.unit === "Rawat Inap") {
    const kls = f.kelasKamar ? ` · ${RIKELAS_LABEL[f.kelasKamar] ?? f.kelasKamar}` : "";
    rows.push({ label: "Ruangan", nilai: f.ruanganNama ? `${f.ruanganNama}${kls}` : "Belum dipilih", status: f.ruanganId ? "ok" : "perlu", langkah: "kunjungan" });
    rows.push({ label: "Bed", nilai: f.bedNama ? `Bed ${f.bedNama}` : "Belum direservasi", status: f.bedId ? "ok" : "opsional", langkah: "kunjungan" });
  } else {
    rows.push({ label: "Ruangan", nilai: f.ruanganNama || "Ditentukan di IGD", status: f.ruanganId ? "ok" : "opsional", langkah: "kunjungan" });
  }
  rows.push({ label: "DPJP", nilai: f.dpjpNama || "Belum dipilih", status: f.dpjpId ? "ok" : "opsional", langkah: "kunjungan" });

  const jenis = optOf(p.jenis).label;
  if (p.jenis === "bpjs-jkn") {
    rows.push({
      label: "Penjamin",
      nilai: peserta ? `${jenis} · ${peserta.jenis} · ${peserta.kelas}` : `${jenis} · belum dicek`,
      status: peserta ? "ok" : "perlu",
      langkah: "penjamin",
    });
  } else if (p.jenis === "asuransi") {
    rows.push({ label: "Penjamin", nilai: p.nama.trim() ? `Asuransi · ${p.nama.trim()}` : "Asuransi · nama belum diisi", status: p.nama.trim() ? "ok" : "perlu", langkah: "penjamin" });
  } else {
    rows.push({ label: "Penjamin", nilai: jenis, status: "ok", langkah: "penjamin" });
  }

  if (perluRujukan) {
    rows.push({
      label: "Rujukan",
      nilai: rujukanLengkap(rujukan) ? rujukan.noRujukan : "Belum dipilih",
      status: rujukanLengkap(rujukan) ? "ok" : "perlu",
      langkah: "rujukan",
    });
  }
  if (bpjs) {
    rows.push({
      label: "SEP",
      nilai: terbitSep ? "Terbit saat didaftarkan" : "Ditangguhkan",
      status: terbitSep ? "ok" : "opsional",
      langkah: terbitSep ? "sep" : "penjamin",
    });
  }
  return rows;
}
