import {
  PENJAMIN_TAGIHAN, UNIT_TAGIHAN,
  type PenjaminTagihan, type SaringanTagihan, type StatusTagihan, type UnitTagihan,
} from "@/lib/billing/saringanTagihan";
import { KELAS_RAWAT, type KelasRawat } from "@/lib/ruangan/jenisRuangan";
import { localYmd } from "@/lib/time/localTime";

export const SEMUA = "semua";
type AtauSemua<T> = T | typeof SEMUA;

export const PERIODE = [SEMUA, "hari-ini", "7-hari", "bulan-ini", "rentang"] as const;
export type Periode = (typeof PERIODE)[number];

export const STATUS_DAFTAR = ["belum-lunas", "dibayar-sebagian", "lunas", "perlu-dikembalikan", "tanpa-biaya"] as const satisfies readonly StatusTagihan[];
export type StatusDaftar = (typeof STATUS_DAFTAR)[number];

export interface SaringanLayar {
  status: AtauSemua<StatusDaftar>;
  unit: AtauSemua<UnitTagihan>;
  penjamin: AtauSemua<PenjaminTagihan>;
  kelas: AtauSemua<KelasRawat>;
  periode: Periode;
  dari: string;
  sampai: string;
}

export const SARINGAN_AWAL: SaringanLayar = {
  status: SEMUA, unit: SEMUA, penjamin: SEMUA, kelas: SEMUA, periode: SEMUA, dari: "", sampai: "",
};

const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

const terpilih = <T extends string>(nilai: AtauSemua<T>): T | undefined => (nilai === SEMUA ? undefined : (nilai as T));

function mundur(kini: Date, hari: number): Date {
  return new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() - hari);
}

export function rentangPeriode({ periode, dari, sampai }: SaringanLayar, kini: Date): { dari?: string; sampai?: string } {
  const hariIni = localYmd(kini);
  switch (periode) {
    case SEMUA:
      return {};
    case "hari-ini":
      return { dari: hariIni, sampai: hariIni };
    case "7-hari":
      return { dari: localYmd(mundur(kini, 6)), sampai: hariIni };
    case "bulan-ini":
      return { dari: localYmd(new Date(kini.getFullYear(), kini.getMonth(), 1)), sampai: hariIni };
    case "rentang":
      return { dari: dari || undefined, sampai: sampai || undefined };
  }
}

export const keSaringanServer = (saringan: SaringanLayar, q: string, kini: Date): SaringanTagihan => ({
  q: q || undefined,
  status: terpilih(saringan.status),
  unit: terpilih(saringan.unit),
  penjamin: terpilih(saringan.penjamin),
  kelas: saringan.unit === "RawatInap" ? terpilih(saringan.kelas) : undefined,
  ...rentangPeriode(saringan, kini),
});

export const kunciSaringan = ({ status, unit, penjamin, kelas, periode, dari, sampai }: SaringanLayar, q: string): string =>
  [status, unit, penjamin, kelas, periode, dari, sampai, q].join("|");

export function keUrl(saringan: SaringanLayar): Record<keyof SaringanLayar, string | null> {
  const berentang = saringan.periode === "rentang";
  const nilai = (kunci: keyof SaringanLayar) => (saringan[kunci] === SARINGAN_AWAL[kunci] ? null : saringan[kunci]);
  return {
    status: nilai("status"),
    unit: nilai("unit"),
    penjamin: nilai("penjamin"),
    kelas: saringan.unit === "RawatInap" ? nilai("kelas") : null,
    periode: nilai("periode"),
    dari: berentang ? nilai("dari") : null,
    sampai: berentang ? nilai("sampai") : null,
  };
}

export function dariUrl(param: Partial<Record<string, string>>): SaringanLayar | null {
  const salahSatu = <T extends string>(nama: string, pilihan: readonly T[]) => pilihan.find((p) => p === param[nama]) ?? SEMUA;
  const tanggal = (nama: string) => {
    const nilai = param[nama] ?? "";
    return TANGGAL.test(nilai) ? nilai : "";
  };
  if (!Object.keys(SARINGAN_AWAL).some((nama) => param[nama] !== undefined)) return null;
  const [dari, sampai] = [tanggal("dari"), tanggal("sampai")];
  return {
    status: salahSatu("status", STATUS_DAFTAR),
    unit: salahSatu("unit", UNIT_TAGIHAN),
    penjamin: salahSatu("penjamin", PENJAMIN_TAGIHAN),
    kelas: salahSatu("kelas", KELAS_RAWAT),
    periode: salahSatu("periode", PERIODE),
    dari,
    sampai: dari && sampai && sampai < dari ? dari : sampai,
  };
}

export const jumlahSaringan = (saringan: SaringanLayar): number =>
  Object.entries(keUrl(saringan)).filter(([nama, nilai]) => nilai !== null && nama !== "dari" && nama !== "sampai").length;

export interface LayarTagihan {
  saringan: SaringanLayar;
  kata: string;
}

export const LAYAR_AWAL: LayarTagihan = { saringan: SARINGAN_AWAL, kata: "" };

export function layarDariTautan(tautan: SaringanLayar | null, tadi: LayarTagihan | null): LayarTagihan | null {
  if (!tautan) return null;
  const sama = tadi !== null && kunciSaringan(tadi.saringan, "") === kunciSaringan(tautan, "");
  return { saringan: tautan, kata: sama ? tadi.kata : "" };
}
