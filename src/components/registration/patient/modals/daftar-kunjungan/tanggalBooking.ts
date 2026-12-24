import { geserTanggal, sekarang } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanWaktu";
import type { KunjunganForm, UnitDaftar } from "./config";

type Kini = ReturnType<typeof sekarang>;
type WaktuForm = Pick<KunjunganForm, "tanggal" | "jam">;

export const bisaPilihTanggal = (unit: UnitDaftar, denganNomor: boolean): boolean =>
  unit === "Rawat Jalan" && !denganNomor;

export const mendatang = ({ tanggal }: Pick<WaktuForm, "tanggal">, kini: Kini = sekarang()): boolean =>
  tanggal > kini.ymd;

export const tanggalPertama = (unit: UnitDaftar, mulaiBesok: boolean, { ymd }: Kini = sekarang()): string =>
  unit === "Rawat Jalan" && mulaiBesok ? geserTanggal(ymd, 1) : ymd;

export const waktuPertama = (unit: UnitDaftar, mulaiBesok: boolean, kini: Kini = sekarang()): WaktuForm =>
  pindahTanggal({ tanggal: kini.ymd, jam: kini.hm }, tanggalPertama(unit, mulaiBesok, kini), kini);

export function pindahTanggal(form: WaktuForm, tanggal: string, kini: Kini = sekarang()): WaktuForm {
  const nanti = mendatang({ tanggal }, kini);
  if (nanti === mendatang(form, kini)) return { tanggal, jam: form.jam };
  return { tanggal, jam: nanti ? "" : kini.hm };
}
