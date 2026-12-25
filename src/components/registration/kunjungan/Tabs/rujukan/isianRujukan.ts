import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { MOCK_SEP_RANAP, getIcdName, type IcdOption } from "./rujukanTypes";

export interface Ranap {
  id: string;
  noSep: string;
  masuk: string;
  pulang: string | null;
  kelas: string | null;
  dxMasuk: IcdOption | null;
  dirawat: boolean;
}

export interface IsianKontrol {
  pilihan: string | null;
  manual: string | null;
  diagnosa?: IcdOption | null;
}

export interface IsianInternal {
  tujuan: string;
  diagnosa: IcdOption | null;
  catatan: string;
}

export const DRAF_KONTROL = jenisDraf<IsianBerdasar<IsianKontrol>>("rujukan-kontrol", "Kontrol pasca ranap");
export const DRAF_INTERNAL = jenisDraf<IsianBerdasar<IsianInternal>>("rujukan-internal", "Rujukan internal");

export const KONTROL_KOSONG: IsianKontrol = { pilihan: null, manual: null };
export const INTERNAL_KOSONG: IsianInternal = { tujuan: "", diagnosa: null, catatan: "" };
export const JUDUL_BUANG_RUJUKAN = "Buang isian rujukan?";
export const PILIHAN_MANUAL = "manual";

const MAKS_RANAP = 5;
const SEP_RE = /^[0-9A-Z]{10,30}$/;

export const RANAP_DEMO: Ranap = {
  id: "demo",
  noSep: MOCK_SEP_RANAP.noSEP,
  masuk: "2026-03-04T08:00:00Z",
  pulang: "2026-03-10T08:00:00Z",
  kelas: MOCK_SEP_RANAP.kelas,
  dxMasuk: { code: MOCK_SEP_RANAP.diagnosa, name: getIcdName(MOCK_SEP_RANAP.diagnosa) },
  dirawat: false,
};

const akhir = (k: KunjunganListItemDTO) => new Date(k.selesaiAt ?? k.waktuKunjungan).getTime();

export function daftarRanap(items: readonly KunjunganListItemDTO[], kunjunganIni: string): Ranap[] {
  return items
    .flatMap((k) => {
      const noSep = k.sep?.noSep;
      const cocok = k.unit === "RawatInap" && k.id !== kunjunganIni && k.status !== "Cancelled";
      return cocok && noSep ? [{ k, noSep }] : [];
    })
    .sort((a, b) => akhir(b.k) - akhir(a.k))
    .slice(0, MAKS_RANAP)
    .map(({ k, noSep }) => ({
      id: k.id,
      noSep,
      masuk: k.waktuKunjungan,
      pulang: k.selesaiAt,
      kelas: k.kelas ? k.kelas.replace(/_/g, " ") : null,
      dxMasuk: k.kodeIcdMasuk ? { code: k.kodeIcdMasuk, name: k.diagnosaMasuk ?? k.kodeIcdMasuk } : null,
      dirawat: k.status !== "Completed",
    }));
}

export function pilihanOtomatis(list: readonly Ranap[], tertaut: string | null): string {
  if (tertaut) return list.find((r) => r.noSep === tertaut)?.id ?? PILIHAN_MANUAL;
  return list.find((r) => !r.dirawat)?.id ?? (list.length === 0 ? PILIHAN_MANUAL : "");
}

export interface PilihanKontrol {
  pilihan: string;
  ranap: Ranap | null;
  manual: string;
  noSep: string;
  diagnosa: IcdOption | null;
}

export function bacaKontrol(
  isian: IsianKontrol,
  list: readonly Ranap[],
  otomatis: string,
  tertaut: string | null,
  dxUtama: Readonly<Record<string, IcdOption | null>>,
): PilihanKontrol {
  const pilihan = isian.pilihan ?? otomatis;
  const ranap = list.find((r) => r.id === pilihan) ?? null;
  const manual = isian.manual ?? (otomatis === PILIHAN_MANUAL ? (tertaut ?? "") : "");
  const bawaan = ranap ? (dxUtama[ranap.id] ?? ranap.dxMasuk) : null;
  return {
    pilihan,
    ranap,
    manual,
    noSep: pilihan === PILIHAN_MANUAL ? manual.trim().toUpperCase() : (ranap?.noSep ?? ""),
    diagnosa: isian.diagnosa === undefined ? bawaan : isian.diagnosa,
  };
}

export function galatKontrol({ pilihan, noSep, diagnosa }: PilihanKontrol): { sep?: string; dx?: string } {
  const manual = pilihan === PILIHAN_MANUAL;
  const sep = !noSep
    ? manual ? "Isi No. SEP rawat inap." : "Pilih SEP rawat inap."
    : manual && !SEP_RE.test(noSep) ? "No. SEP 10–30 huruf/angka tanpa spasi." : undefined;
  return { sep, dx: diagnosa ? undefined : "Pilih diagnosa kontrol (ICD-10)." };
}
