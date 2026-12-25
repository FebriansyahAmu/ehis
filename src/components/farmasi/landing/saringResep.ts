import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { UnitAsal } from "../farmasiShared";
import type { UrutResep } from "./farmasiLanding";

export type SaringTahap = "aktif" | "belum" | "telaah" | "siapkan" | "selesai" | "kembali" | "semua";
export type PenandaResep = "ham" | "cito" | "pulang" | "lewat" | "tanpaNomor";
export type TampilanResep = "kartu" | "daftar";

export interface SaringResep {
  tahap: SaringTahap;
  penanda: ReadonlySet<PenandaResep>;
  q: string;
  unit: UnitAsal | "Semua";
  urut: UrutResep;
  tampilan: TampilanResep;
  halaman: number;
}

export const SARING_AWAL: SaringResep = {
  tahap: "aktif",
  penanda: new Set(),
  q: "",
  unit: "Semua",
  urut: "prioritas",
  tampilan: "kartu",
  halaman: 1,
};

export const INGATAN_SARING = makeIngatan<SaringResep>({ maks: 1 });
