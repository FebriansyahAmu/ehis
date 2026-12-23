import type { KelompokPasien } from "@/lib/schemas/antrean/nilai";
import type { LoketDTO, PoliAntreanDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";

export function namaLoketBaru(loket: readonly LoketDTO[]): string {
  const terpakai = new Set(loket.map((l) => l.nama.toLowerCase()));
  let ke = loket.length + 1;
  while (terpakai.has(`loket ${ke}`)) ke += 1;
  return `Loket ${ke}`;
}

export function pemilikHuruf(pos: readonly PosDTO[], huruf: string, kecuali: string): LoketDTO | null {
  return pos.flatMap((p) => p.loket).find((l) => l.huruf === huruf && l.id !== kecuali) ?? null;
}

const menerima = (pos: readonly PosDTO[], kelompok?: KelompokPasien) =>
  pos.some((p) => (!kelompok || p.kelompokPasienBaru.includes(kelompok)) && p.loket.some((l) => l.terimaNomor));

export function peringatanLoket(pos: readonly PosDTO[]): string | null {
  if (!menerima(pos)) return "Tidak ada loket yang menerima nomor. Pasien baru belum bisa mengambil nomor di anjungan.";
  const tanpa = (["BPJS", "Umum"] as const).filter((kelompok) => !menerima(pos, kelompok));
  if (tanpa.length === 0) return null;
  return `Belum ada loket untuk pasien baru ${tanpa.join(" dan ")}. Anjungan mengarahkannya ke loket lain yang masih menerima nomor.`;
}

export const jumlahPos = (pos: readonly PosDTO[], poliId: string): number =>
  pos.filter((p) => p.poliIds.includes(poliId)).length;

export const belumDilayani = (pos: readonly PosDTO[], poli: PoliAntreanDTO): boolean =>
  poli.aktif && jumlahPos(pos, poli.id) === 0;
