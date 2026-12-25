import { KODE_BUTIR, type KodeButir } from "@/lib/informed-consent/aturanIc";
import type { ButirInformasiDTO, PenandaDetailDTO } from "@/lib/schemas/informedConsent/informedConsent";

const KODE: ReadonlySet<string> = new Set(KODE_BUTIR);

const objek = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const teks = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export function bacaInformasi(v: unknown): ButirInformasiDTO[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((b) =>
    objek(b) && typeof b.kode === "string" && KODE.has(b.kode)
      ? [{ kode: b.kode as KodeButir, isi: String(b.isi ?? ""), dipahami: b.dipahami === true }]
      : [],
  );
}

export function bacaPenanda(v: unknown): PenandaDetailDTO | null {
  if (!objek(v)) return null;
  const jenisKelamin = v.jenisKelamin === "L" || v.jenisKelamin === "P" ? v.jenisKelamin : undefined;
  return { jenisKelamin, tglLahir: teks(v.tglLahir), alamat: teks(v.alamat), telepon: teks(v.telepon) };
}

export function bacaPenerjemah(v: unknown): { nama: string; bahasa: string } | null {
  const nama = objek(v) ? teks(v.nama) : undefined;
  return objek(v) && nama ? { nama, bahasa: String(v.bahasa ?? "") } : null;
}

export function bacaTtdLain(v: unknown, peran: "dokter" | "saksi"): string | null {
  const ttd = objek(v) ? v[peran] : null;
  return objek(ttd) ? (teks(ttd.data) ?? null) : null;
}
