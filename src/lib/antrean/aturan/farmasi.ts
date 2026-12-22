export type KeadaanResep = "tanpa" | "menunggu" | "disiapkan" | "selesai";

const BELUM_DITELAAH = ["Menunggu", "Diterima"];
const DISIAPKAN = ["Ditelaah", "Siap Diserahkan"];

export function keadaanResep(status: readonly string[]): KeadaanResep {
  const ada = (dicari: readonly string[]) => status.some((s) => dicari.includes(s));
  if (ada(DISIAPKAN)) return "disiapkan";
  if (ada(BELUM_DITELAAH)) return "menunggu";
  if (ada(["Selesai"])) return "selesai";
  return ada(["Dikembalikan"]) ? "menunggu" : "tanpa";
}
