import { ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { Jawaban } from "./jawaban";

const JAM_MS = 3_600_000;

export interface Perpindahan {
  id?: string | null;
  selesaiAt: Date | null;
  dariKelas: string | null;
  keKelas: string | null;
}

export interface RiwayatRawat {
  mulaiAt: Date;
  pindah: readonly Perpindahan[];
}

export interface SaatMasuk {
  pada: Date;
  mutasiId: string | null;
}

type Selesai<T> = T & { selesaiAt: Date };

const berurutan = <T extends Perpindahan>(pindah: readonly T[]): Selesai<T>[] =>
  pindah.filter((p): p is Selesai<T> => p.selesaiAt !== null).sort((a, b) => a.selesaiAt.getTime() - b.selesaiAt.getTime());

function terakhirMasuk({ mulaiAt, pindah }: RiwayatRawat, termasuk: (kelas: string | null) => boolean): SaatMasuk {
  const masuk = berurutan(pindah).findLast(({ dariKelas, keKelas }) => termasuk(keKelas) && !termasuk(dariKelas));
  return masuk ? { pada: masuk.selesaiAt, mutasiId: masuk.id ?? null } : { pada: mulaiAt, mutasiId: null };
}

export const masukIntensif = (rawat: RiwayatRawat): SaatMasuk => terakhirMasuk(rawat, ruangIntensif);

export const masukJenis = (rawat: RiwayatRawat, jenis: JenisIntensif): SaatMasuk => terakhirMasuk(rawat, (kelas) => kelas === jenis);

interface PindahRuangan extends Perpindahan {
  dariRuanganNama: string | null;
  keRuanganNama: string;
}

export function namaRuanganPada(pindah: readonly PindahRuangan[], waktu: Date, kini: string | null): string | null {
  const selesai = berurutan(pindah);
  const berikutnya = selesai.find(({ selesaiAt }) => selesaiAt > waktu);
  return berikutnya ? berikutnya.dariRuanganNama : selesai.at(-1)?.keRuanganNama ?? kini;
}

export interface MasaIntensif {
  masukAt: Date;
  keluarAt: Date | null;
}

export function masaIntensif({ mulaiAt, pindah }: RiwayatRawat, kelasKini: string | null): MasaIntensif[] {
  const urut = berurutan(pindah);
  const tempat = [{ pada: mulaiAt, kelas: urut[0] ? urut[0].dariKelas : kelasKini }, ...urut.map(({ selesaiAt, keKelas }) => ({ pada: selesaiAt, kelas: keKelas }))];
  return tempat.reduce<MasaIntensif[]>((masa, { pada, kelas }) => {
    const berjalan = masa.at(-1)?.keluarAt === null;
    if (ruangIntensif(kelas) === berjalan) return masa;
    return berjalan ? [...masa.slice(0, -1), { ...masa[masa.length - 1], keluarAt: pada }] : [...masa, { masukAt: pada, keluarAt: null }];
  }, []);
}

export function diIntensifPada({ pindah }: Pick<RiwayatRawat, "pindah">, waktu: Date): boolean {
  const urut = berurutan(pindah);
  const terakhir = urut.findLast(({ selesaiAt }) => selesaiAt <= waktu);
  return ruangIntensif(terakhir ? terakhir.keKelas : urut[0]?.dariKelas ?? null);
}

export function jamSejakKeluar({ pindah }: RiwayatRawat, sampai: Date): number | null {
  const keluar = berurutan(pindah).findLast((p) => p.selesaiAt < sampai && ruangIntensif(p.dariKelas) && !ruangIntensif(p.keKelas));
  return keluar ? (sampai.getTime() - keluar.selesaiAt.getTime()) / JAM_MS : null;
}

const JAM_KEMBALI = 72;

export function kembaliCepat(rawat: RiwayatRawat, sampai: Date): number | null {
  const jam = jamSejakKeluar(rawat, sampai);
  return jam !== null && jam <= JAM_KEMBALI ? Math.floor(jam) : null;
}

export function sambungAdmisi(igd: RiwayatRawat, ranap: RiwayatRawat & { kelas: string | null }): RiwayatRawat {
  const diIgd = berurutan(igd.pindah);
  const [pertama] = berurutan(ranap.pindah);
  const admisi: Perpindahan = {
    selesaiAt: ranap.mulaiAt,
    dariKelas: diIgd.at(-1)?.keKelas ?? null,
    keKelas: pertama ? pertama.dariKelas : ranap.kelas,
  };
  return { mulaiAt: igd.mulaiAt, pindah: [...diIgd, admisi, ...ranap.pindah] };
}

export interface PenilaianSaat {
  pada: Date;
  jawaban: Jawaban | null;
  mutasiId: string | null;
}

export const sejakMasuk = (masuk: SaatMasuk, { pada, jawaban, mutasiId }: PenilaianSaat): boolean =>
  pada >= masuk.pada || (jawaban === "Terima" && mutasiId === masuk.mutasiId);
