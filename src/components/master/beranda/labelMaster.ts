import { MODALITAS_LABEL } from "@/components/master/katalog-radiologi/katalogRadiologiShared";
import { LOCATION_TYPE_LABEL } from "@/components/master/ruangan/ruanganShared";
import type { JenisKomposisi } from "@/lib/master/beranda/komposisi";
import { GOLONGAN_CFG } from "@/lib/master/obatMock";
import { SPESIALIS_LABEL } from "@/lib/schemas/dokter";

const ANGKA = new Intl.NumberFormat("id-ID");

export const angka = (n: number): string => ANGKA.format(n);

const GOLONGAN_LABEL = Object.fromEntries(Object.entries(GOLONGAN_CFG).map(([kunci, { label }]) => [kunci, label]));

const LABEL_IRISAN: Record<JenisKomposisi, Readonly<Record<string, string>>> = {
  obat: GOLONGAN_LABEL,
  laboratorium: {},
  radiologi: MODALITAS_LABEL,
  dokter: SPESIALIS_LABEL,
  ruangan: LOCATION_TYPE_LABEL,
  tempatTidur: LOCATION_TYPE_LABEL,
};

export const labelIrisan = (jenis: JenisKomposisi, kunci: string | null): string =>
  kunci ? (LABEL_IRISAN[jenis][kunci] ?? kunci.replaceAll("_", " ")) : "Belum diisi";

const format = (opsi: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { ...opsi, timeZone: "UTC" });
const BULAN = format({ month: "long", year: "numeric" });
const BULAN_PENDEK = format({ month: "short" });
const HARI = format({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const HARI_PENDEK = format({ day: "numeric", month: "short" });

const perHari = (periode: string): boolean => periode.length > 7;

export const labelPeriode = (periode: string): string => (perHari(periode) ? HARI : BULAN).format(new Date(periode));

export const labelPeriodePendek = (periode: string): string =>
  (perHari(periode) ? HARI_PENDEK : BULAN_PENDEK).format(new Date(periode));
