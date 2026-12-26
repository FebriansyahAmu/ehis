import type { CaraMinta, TambahanLabBody, TesTambahanDTO } from "@/lib/schemas/lab/tambahan";

export interface IsianTambahan {
  tes: readonly string[];
  dokter: { pegawaiId: string; nama: string } | null;
  cara: CaraMinta | null;
  alasan: string;
}

export type MedanTambahan = "tes" | "dokter" | "cara" | "alasan";

export const TAMBAHAN_KOSONG: IsianTambahan = { tes: [], dokter: null, cara: null, alasan: "" };

export const tukarTes = (tes: readonly string[], id: string): string[] =>
  tes.includes(id) ? tes.filter((t) => t !== id) : [...tes, id];

export const perluAlasan = (pilihan: readonly TesTambahanDTO[]): TesTambahanDTO[] => pilihan.filter((t) => t.putusan.izin === "alasan");

export function periksaTambahan({ tes, dokter, cara, alasan }: IsianTambahan, pilihan: readonly TesTambahanDTO[]): Record<MedanTambahan, string | null> {
  return {
    tes: tes.length > 0 ? null : "Pilih minimal satu pemeriksaan",
    dokter: dokter ? null : "Pilih dokter yang meminta",
    cara: cara ? null : "Pilih cara permintaannya",
    alasan: alasan.trim() || perluAlasan(pilihan).length === 0 ? null : "Tulis kenapa sampelnya masih layak dipakai",
  };
}

export const medanSalah = (galat: Record<MedanTambahan, string | null>): MedanTambahan | undefined =>
  (["tes", "dokter", "cara", "alasan"] as const).find((m) => galat[m]);

export const bodyTambahan = ({ tes, dokter, cara, alasan }: IsianTambahan): TambahanLabBody | null =>
  dokter && cara ? { tes: [...tes], dokterId: dokter.pegawaiId, cara, alasan } : null;
