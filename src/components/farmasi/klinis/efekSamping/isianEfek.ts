import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { DerajatAlergi, Kausalitas, Kesudahan, KriteriaSerius, TindakanObat } from "@/lib/farmasi/klinis/katalog";
import type { IsianNaranjo } from "@/lib/farmasi/klinis/naranjo";
import { localInputToIso } from "@/lib/time/localTime";

export const BUKAN_ALERGI = "Bukan alergi";
export type PilihanAlergi = typeof BUKAN_ALERGI | DerajatAlergi;

export interface IsianEfek {
  obat: string[];
  obatLain: string;
  waktu: string;
  gejala: string;
  uraian: string;
  serius: KriteriaSerius[];
  tindakan: TindakanObat | null;
  kesudahan: Kesudahan | null;
  alergi: PilihanAlergi | null;
  kausalitas: Kausalitas | null;
  naranjo: IsianNaranjo;
}

export const EFEK_KOSONG: IsianEfek = {
  obat: [], obatLain: "", waktu: "", gejala: "", uraian: "", serius: [], tindakan: null, kesudahan: null, alergi: null, kausalitas: null, naranjo: {},
};

export const DRAF_EFEK = jenisDraf<IsianBerdasar<IsianEfek>>("farmasi-efek-samping", "Efek samping obat");

export const pisahkan = (teks: string): string[] => [...new Set(teks.split(/[,;\n]/).map((t) => t.trim()).filter(Boolean))];

export const susunEfek = ({ obat, obatLain, waktu, gejala, alergi, ...isi }: IsianEfek) => ({
  ...isi,
  jenis: "EfekSamping",
  obat: [...obat.map((resepItemId) => ({ resepItemId })), ...pisahkan(obatLain).map((nama) => ({ nama }))],
  waktu: localInputToIso(waktu) ?? "",
  gejala: pisahkan(gejala),
  alergi: alergi === null ? undefined : alergi === BUKAN_ALERGI ? null : alergi,
});
