// State form Pemeriksaan Fisik + konversi ke input API + draf antartab (memori, bukan storage).
// Pemeriksaan baru SELALU mulai dari "tidak diperiksa" — tidak ada prefill otomatis dari pemeriksaan lama
// (cegah salin-tempel temuan basi). Salinan hanya lewat aksi eksplisit `salinAbnormal`.

import {
  SISTEM_BY_KEY, periksaIsian,
  type Gizi, type HasilSistem, type Kesadaran, type Ku, type GalatFisik,
} from "@/lib/pemeriksaan/fisik/katalogFisik";
import type { PemeriksaanFisikDTO, PemeriksaanFisikInput } from "@/lib/api/pemeriksaan/pemeriksaanFisik";

export interface FormFisik {
  waktu: string; // "YYYY-MM-DDTHH:mm" jam dinding RS (DateTimePicker)
  dokter: string;
  ku: Ku;
  kesadaran: Kesadaran;
  gizi: Gizi;
  orientasi: { waktu: boolean; tempat: boolean; orang: boolean };
  catatanGeneralis: string;
  sistem: Record<string, HasilSistem>;
  kesimpulan: string;
}

const p2 = (n: number) => String(n).padStart(2, "0");
export function sekarangLokal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export function formKosong(dokter = ""): FormFisik {
  return {
    waktu: sekarangLokal(),
    dokter,
    ku: "Baik",
    kesadaran: "Composmentis",
    gizi: "Baik",
    orientasi: { waktu: true, tempat: true, orang: true },
    catatanGeneralis: "",
    sistem: {},
    kesimpulan: "",
  };
}

/** Bandingkan dua form tanpa waktu & dokter (penanda "ada isian belum disimpan"). */
export function formBerubah(a: FormFisik, b: FormFisik): boolean {
  return JSON.stringify({ ...a, waktu: "", dokter: "" }) !== JSON.stringify({ ...b, waktu: "", dokter: "" });
}

/** Salin hanya sistem ABNORMAL pemeriksaan terakhir — untuk dinilai ulang, bukan disalin utuh. */
export function salinAbnormal(form: FormFisik, dto: PemeriksaanFisikDTO): FormFisik {
  const sistem = { ...form.sistem };
  for (const [k, h] of Object.entries(dto.sistem)) {
    if (h.status === "abnormal" && SISTEM_BY_KEY.has(k)) sistem[k] = { ...h, temuan: [...h.temuan] };
  }
  return { ...form, sistem };
}

export function galatForm(f: FormFisik): GalatFisik[] {
  const g = periksaIsian(f.sistem);
  if (!f.waktu) g.unshift({ kunci: "waktu", pesan: "Isi waktu pemeriksaan" });
  return g;
}

/** Jam dinding (tanpa offset) → ISO memakai zona browser = zona RS (konvensi form EHIS). */
function lokalKeIso(lokal: string): string | undefined {
  const d = new Date(lokal);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function keInput(f: FormFisik): PemeriksaanFisikInput {
  return {
    waktuPemeriksaan: lokalKeIso(f.waktu),
    dokterPemeriksa: f.dokter || undefined,
    ku: f.ku,
    kesadaran: f.kesadaran,
    gizi: f.gizi,
    orientasi: f.orientasi,
    catatanGeneralis: f.catatanGeneralis.trim() || undefined,
    sistem: f.sistem,
    catatanUmum: f.kesimpulan.trim() || undefined,
  };
}

// ── Draf antartab: bertahan selama sesi halaman (pindah tab rekam medis tidak menghapus isian) ──
const DRAF = new Map<string, FormFisik>();
export const ambilDraf = (kunjunganId: string) => DRAF.get(kunjunganId);
export const simpanDraf = (kunjunganId: string, f: FormFisik) => { DRAF.set(kunjunganId, f); };
export const hapusDraf = (kunjunganId: string) => { DRAF.delete(kunjunganId); };
