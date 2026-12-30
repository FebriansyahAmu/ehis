// Validasi per langkah + ringkasan langsung dialog "Daftarkan kunjungan".
// Galat dihitung saat render sesudah menekan Lanjut (tidak per ketikan); fokus ke isian salah pertama.

import type { BpjsData } from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import { groupDigits, optOf } from "@/components/registration/kunjungan/Tabs/penjamin/penjaminConfig";
import { labelKelas } from "@/lib/ruangan/jenisRuangan";
import { fmtTanggalPanjang } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanWaktu";
import {
  SUMBER_RUJUKAN_LABEL, triaseLabel,
  type KelasDecision, type KelompokPeriksa, type KunjunganForm, type LangkahDaftar, type PenjaminForm, type RujukanPick,
} from "./config";

export type MedanKunjungan = "jam" | "poli" | "ruangan" | "dpjp";
export type GalatKunjungan = Partial<Record<MedanKunjungan, string>>;
export const URUTAN_KUNJUNGAN: readonly MedanKunjungan[] = ["jam", "poli", "ruangan", "dpjp"];

export const dpjpWajib = (f: KunjunganForm, denganNomor: boolean): boolean =>
  denganNomor || (f.unit === "Rawat Jalan" && f.dokterPoliAda === true);

export function validasiKunjungan(f: KunjunganForm, wajibDpjp = false): GalatKunjungan {
  const g: GalatKunjungan = {};
  if (!f.jam) g.jam = "Isi jam kedatangan (24 jam, mis. 08:30).";
  if (f.unit === "Rawat Jalan" && !f.poli.trim()) g.poli = "Pilih poli tujuan.";
  if (f.unit === "Rawat Inap" && !f.ruanganId) g.ruangan = "Pilih ruangan rawat inap.";
  if (wajibDpjp && !f.dpjpId) g.dpjp = "Pilih dokter yang akan melayani pasien di poli ini.";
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
  adaSep: boolean;
  booking: boolean;
}): BarisRingkas[] {
  const { form: f, penjamin: p, peserta, rujukan, perluRujukan, bpjs, adaSep, booking } = ctx;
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
    const kls = f.kelasKamar ? ` · ${labelKelas(f.kelasKamar)}` : "";
    rows.push({ label: "Ruangan", nilai: f.ruanganNama ? `${f.ruanganNama}${kls}` : "Belum dipilih", status: f.ruanganId ? "ok" : "perlu", langkah: "kunjungan" });
    rows.push({ label: "Bed", nilai: f.bedNama ? `Bed ${f.bedNama}` : "Belum direservasi", status: f.bedId ? "ok" : "opsional", langkah: "kunjungan" });
  } else {
    rows.push({ label: "Ruangan", nilai: f.ruanganNama || "Ditentukan di IGD", status: f.ruanganId ? "ok" : "opsional", langkah: "kunjungan" });
  }
  rows.push({ label: "DPJP", nilai: f.dpjpNama || "Belum dipilih", status: f.dpjpId ? "ok" : dpjpWajib(f, false) ? "perlu" : "opsional", langkah: "kunjungan" });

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
      nilai: adaSep ? "Terbit saat didaftarkan" : booking ? "Diterbitkan pada hari kunjungan" : "Ditangguhkan",
      status: adaSep ? "ok" : "opsional",
      langkah: adaSep ? "sep" : "penjamin",
    });
  }
  return rows;
}

// ── Ringkasan langkah Periksa (per kelompok + tombol Ubah ke langkahnya) ──

export function susunPeriksa(ctx: {
  form: KunjunganForm;
  penjamin: PenjaminForm;
  peserta: BpjsData | null;
  rujukan: RujukanPick;
  perluRujukan: boolean;
  bpjs: boolean;
}): KelompokPeriksa[] {
  const { form: f, penjamin, peserta, rujukan, perluRujukan, bpjs } = ctx;
  const kelompok: KelompokPeriksa[] = [
    {
      judul: "Kunjungan",
      langkah: "kunjungan",
      baris: [
        { label: "Unit", nilai: f.unit },
        { label: "Waktu", nilai: `${fmtTanggalPanjang(f.tanggal)}, ${f.jam}` },
        { label: "Cara masuk", nilai: f.caraMasuk || "—" },
        ...(f.unit === "Rawat Jalan" ? [{ label: "Poli", nilai: f.poli || "—" }] : []),
        ...(f.unit !== "Rawat Jalan"
          ? [{ label: "Ruangan", nilai: f.ruanganNama ? `${f.ruanganNama}${f.kelasKamar ? ` · ${labelKelas(f.kelasKamar)}` : ""}` : "Ditentukan kemudian" }]
          : []),
        ...(f.unit === "Rawat Inap" ? [{ label: "Bed", nilai: f.bedNama ? `Bed ${f.bedNama} (direservasi)` : "Belum direservasi" }] : []),
        ...(f.unit === "IGD"
          ? [{ label: "Triase", nilai: f.triaseId && f.triaseKet ? `Tertaut · ${f.triaseKet}` : triaseLabel(f.triase) || "Ditentukan perawat IGD" }]
          : []),
        { label: "DPJP", nilai: f.dpjpNama || "Ditetapkan kemudian" },
        ...(f.paketNama ? [{ label: "Paket", nilai: f.paketNama }] : []),
        ...(f.keluhan.trim() ? [{ label: "Keluhan", nilai: f.keluhan.trim() }] : []),
      ],
    },
    {
      judul: "Penjamin",
      langkah: "penjamin",
      baris: [
        { label: "Jenis", nilai: optOf(penjamin.jenis).label },
        ...(bpjs && peserta
          ? [
              { label: "Peserta", nilai: peserta.nama },
              { label: "No. kartu", nilai: groupDigits(peserta.noKartu) },
              { label: "Hak kelas", nilai: `${peserta.jenis} · ${peserta.kelas}` },
              { label: "Status", nilai: peserta.status === "Aktif" ? "Peserta aktif" : "Tidak aktif" },
            ]
          : []),
        ...(penjamin.jenis === "asuransi" ? [{ label: "Asuransi", nilai: penjamin.nama || "—" }, { label: "No. polis", nilai: penjamin.noPolis || "—" }] : []),
        ...(penjamin.jenis === "bpjs-naker" ? [{ label: "No. KPJ", nilai: penjamin.kpj || "—" }] : []),
      ],
    },
  ];
  if (perluRujukan) {
    kelompok.push({
      judul: "Rujukan",
      langkah: "rujukan",
      baris: [
        { label: "Sumber", nilai: SUMBER_RUJUKAN_LABEL[rujukan.source] },
        { label: "No. rujukan", nilai: rujukan.noRujukan || "—" },
        { label: "Diagnosa", nilai: rujukan.diagnosa ? `${rujukan.diagnosa.code} · ${rujukan.diagnosa.name}` : "—" },
      ],
    });
  }
  return kelompok;
}
