import { sebutPantau } from "@/lib/intensif/pantau/baca";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import { jamLokal, localYmd, waktuSingkat } from "@/lib/time/localTime";
import { mL, selisihMl } from "../../cairan/katalogCairan";
import { ttvSnippet } from "../../cppt/ttvSnippet";

type BahanRingkasan = Pick<LembarPantauDTO, "terkini" | "pantauTerakhir" | "cairan" | "mulaiAt" | "akhirAt">;

function tandaVital(terkini: BahanRingkasan["terkini"]): string | null {
  if (!terkini) return null;
  const waktuObservasi = Object.values(terkini.waktu).reduce<string | null>((akhir, waktu) => (waktu && (!akhir || waktu > akhir) ? waktu : akhir), null);
  return waktuObservasi && ttvSnippet({ terkini, terakhir: { waktuObservasi, tanggal: localYmd(waktuObservasi), jam: jamLokal(waktuObservasi) } });
}

function pantauan(terakhir: BahanRingkasan["pantauTerakhir"]): string | null {
  const isi = terakhir && sebutPantau(terakhir);
  return isi ? `Pantau ${waktuSingkat(terakhir.waktuObservasi)}: ${isi}.` : null;
}

function cairan({ cairan: { hari }, mulaiAt, akhirAt }: BahanRingkasan, kini: string): string | null {
  if (!hari.tercatat) return null;
  const sampai = akhirAt < kini ? akhirAt : kini;
  const iwl = hari.iwl === null ? "IWL belum dihitung" : `sudah dikurangi IWL ${mL(hari.iwl)}`;
  return `Cairan ${waktuSingkat(mulaiAt)} sampai ${waktuSingkat(sampai)}: masuk ${mL(hari.masuk)}, keluar ${mL(hari.keluar)}, balans ${selisihMl(hari.selisih)} (${iwl}).`;
}

export const ringkasanLembar = (lembar: BahanRingkasan, kini: string): string | null =>
  [tandaVital(lembar.terkini), pantauan(lembar.pantauTerakhir), cairan(lembar, kini)].filter(Boolean).join("\n") || null;
