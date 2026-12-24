import { namaLoket } from "@/lib/antrean/loketAntrean";
import type { KelompokPasien, LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { DepoDTO, LoketDTO, PoliAntreanDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";

export function namaLoketBaru({ layanan, loket }: Pick<PosDTO, "layanan" | "loket">): string {
  const terpakai = new Set(loket.map((l) => l.nama.toLowerCase()));
  let ke = loket.length + 1;
  while (terpakai.has(namaLoket(layanan, ke).toLowerCase())) ke += 1;
  return namaLoket(layanan, ke);
}

export const posLayanan = (pos: readonly PosDTO[], layanan: LayananLoket): PosDTO[] =>
  pos.filter((p) => p.layanan === layanan);

export function pemilikHuruf(pos: readonly PosDTO[], huruf: string, kecuali: string): LoketDTO | null {
  return pos.flatMap((p) => p.loket).find((l) => l.huruf === huruf && l.id !== kecuali) ?? null;
}

const menerima = (pos: readonly PosDTO[], kelompok?: KelompokPasien) =>
  pos.some((p) => (!kelompok || p.kelompokPasienBaru.includes(kelompok)) && p.loket.some((l) => l.terimaNomor));

function peringatanAdmisi(pos: readonly PosDTO[]): string | null {
  if (!menerima(pos)) return "Tidak ada loket yang menerima nomor. Pasien baru belum bisa mengambil nomor di anjungan.";
  const tanpa = (["BPJS", "Umum"] as const).filter((kelompok) => !menerima(pos, kelompok));
  if (tanpa.length === 0) return null;
  return `Belum ada loket untuk pasien baru ${tanpa.join(" dan ")}. Anjungan mengarahkannya ke loket lain yang masih menerima nomor.`;
}

const sebut = (nama: readonly string[]): string => new Intl.ListFormat("id-ID").format(nama);

export const teksDepoPos = ({ depo }: Pick<PosDTO, "depo">): string =>
  depo.length === 0
    ? "Farmasi, memanggil semua nomor FA"
    : `Farmasi, hanya memanggil nomor FA yang obatnya disiapkan di ${sebut(depo.map((d) => d.nama))}`;

function peringatanFarmasi(pos: readonly PosDTO[], depo: readonly DepoDTO[]): string | null {
  const berloket = pos.filter((p) => p.loket.length > 0);
  if (berloket.length === 0) return "Belum ada loket farmasi, jadi nomor farmasi belum bisa dipanggil.";
  if (berloket.some((p) => p.depo.length === 0)) return null;
  const dilayani = new Set(berloket.flatMap((p) => p.depo.map((d) => d.id)));
  const tanpa = depo.filter((d) => !dilayani.has(d.id)).map((d) => d.nama);
  if (tanpa.length === 0) return null;
  return `Belum ada loket farmasi untuk obat dari ${sebut(tanpa)}, jadi nomor pasiennya belum bisa dipanggil.`;
}

export const peringatanLoket = (pos: readonly PosDTO[], depo: readonly DepoDTO[]): string[] =>
  [
    peringatanAdmisi(posLayanan(pos, "Admisi")),
    peringatanFarmasi(posLayanan(pos, "Farmasi"), depo),
  ].filter((p) => p !== null);

export const jumlahPos = (pos: readonly PosDTO[], poliId: string): number =>
  pos.filter((p) => p.poliIds.includes(poliId)).length;

export const belumDilayani = (pos: readonly PosDTO[], poli: PoliAntreanDTO): boolean =>
  poli.aktif && jumlahPos(pos, poli.id) === 0;
