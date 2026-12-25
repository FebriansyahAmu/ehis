import { localYmd } from "@/lib/time/localTime";

const JAM = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });

export const dariHariIni = (pada: number, kini = new Date()): boolean => localYmd(new Date(pada)) === localYmd(kini);

export function waktuDraf(pada: number, kini = new Date()): string {
  const jam = `pukul ${JAM.format(pada)}`;
  return dariHariIni(pada, kini) ? jam : `${TANGGAL.format(pada)} ${jam}`;
}
