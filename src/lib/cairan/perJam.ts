import { balansHari, type EntriCairan, type SumberBalans } from "./balans";

const MENIT_MS = 60_000;
const SEJAM = 60;
const SEHARI = 1440;

export interface EntriPukul extends EntriCairan {
  waktu: string;
  kategori: string;
}

export type SumberCairan<T> = Omit<SumberBalans, "entri"> & { entri: readonly T[] };

export interface JamCairan<T> {
  masuk: number | null;
  keluar: number | null;
  urine: number | null;
  balans: number | null;
  entri: T[];
}

const menitHari = (pukul: string): number => Number(pukul.slice(0, 2)) * SEJAM + Number(pukul.slice(3, 5));
const geser = (jamDinding: string, menit: number): string => new Date(Date.parse(`${jamDinding}Z`) + menit * MENIT_MS).toISOString().slice(0, 16);
const jamKe = ({ waktu }: EntriPukul, mulai: string): number => Math.floor(((menitHari(waktu) - menitHari(mulai) + SEHARI) % SEHARI) / SEJAM);

function jumlah(entri: readonly EntriPukul[], dipilih: (entri: EntriPukul) => boolean): number | null {
  const termasuk = entri.filter((e) => !e.batal && dipilih(e));
  return termasuk.length > 0 ? termasuk.reduce((total, { volume }) => total + volume, 0) : null;
}

export function cairanPerJam<T extends EntriPukul>(sumber: SumberCairan<T>, tanggal: string): JamCairan<T>[] {
  const { aturan: { Pagi }, masa, kini } = sumber;
  const awal = `${tanggal}T${Pagi}`;
  const sampai = masa.akhir !== null && masa.akhir < kini ? masa.akhir : kini;
  const hariItu = sumber.entri.filter((e) => e.tanggal === tanggal).map((entri) => ({ entri, jam: jamKe(entri, Pagi) }));

  return Array.from({ length: SEHARI / SEJAM }, (_, i) => {
    const mulai = geser(awal, i * SEJAM);
    const akhir = geser(mulai, SEJAM);
    const entri = hariItu.filter(({ jam }) => jam === i).map((e) => e.entri);
    const dirawat = mulai <= sampai && akhir > masa.mulai;
    const hinggaJamIni = { ...sumber, entri: hariItu.filter(({ jam }) => jam <= i).map((e) => e.entri), kini: akhir < sampai ? akhir : sampai };
    return {
      masuk: jumlah(entri, ({ tipe }) => tipe === "intake"),
      keluar: jumlah(entri, ({ tipe }) => tipe === "output"),
      urine: jumlah(entri, ({ kategori }) => kategori === "Urine"),
      balans: dirawat ? balansHari(hinggaJamIni, tanggal).selisih : null,
      entri,
    };
  });
}
