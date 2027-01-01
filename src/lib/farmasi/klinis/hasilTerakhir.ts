import { ejaanBaku, kataDari } from "@/lib/alergi/ejaan";
import { angkaHasil } from "@/lib/lab/angkaHasil";
import type { AsalHasil, HasilTerakhirDTO, NilaiPantau, ParameterDicari } from "@/lib/schemas/farmasi/klinis";
import type { ParameterVital, TandaVital } from "@/lib/vital/parameter";
import { mapTerkini, type VitalTerkini } from "@/lib/vital/terkini";

export interface HasilPasien {
  asal: AsalHasil;
  nama: string;
  satuan: string;
  nilai: string;
  waktu: string;
  spesimen: string | null;
}

const SEBUTAN_SAMA = new Map(Object.entries({
  k: "kalium", na: "natrium", cl: "klorida", ca: "kalsium", mg: "magnesium", cr: "kreatinin", sgpt: "alt", sgot: "ast",
  hb: "hemoglobin", hgb: "hemoglobin", ht: "hematokrit", hct: "hematokrit", plt: "trombosit", wbc: "leukosit", rbc: "eritrosit",
}).map(([singkat, lengkap]) => [ejaanBaku(singkat), ejaanBaku(lengkap)]));

const BUKAN_DARAH: readonly (readonly [RegExp, string])[] = [
  [/urin/i, "urin"], [/feses|tinja/i, "feses"], [/sputum|dahak/i, "sputum"], [/lcs|csf|serebrospinal|likuor/i, "lcs"], [/cairan|pleura|asites|swab|usap/i, "cairan"],
];

const kata = (teks: string): Set<string> => new Set(kataDari(teks.replace(/[()]/g, " ")).map((k) => SEBUTAN_SAMA.get(k) ?? k));

export const spesimenBukanDarah = (keterangan: string): string | null => BUKAN_DARAH.find(([pola]) => pola.test(keterangan))?.[1] ?? null;

const KETERANGAN = kata("darah serum plasma kadar");
const SAAT_AMBIL = kata("puasa sewaktu jam pp");
const BERMUATAN_SATU = kata("kalium natrium klorida");

interface Terukur {
  nilai: number | null;
  waktu?: string | null;
}

interface SebutanVital {
  nama: string;
  sebutan: Set<string>;
  pelengkap: Set<string>;
  satuan: string;
  baca: (vital: VitalTerkini) => Terukur;
}

const dari = (parameter: ParameterVital, nilai: (v: TandaVital) => number | null) =>
  ({ vitalSigns, waktu }: VitalTerkini): Terukur => ({ nilai: nilai(vitalSigns), waktu: waktu[parameter] });

const VITAL: readonly SebutanVital[] = [
  { nama: "Tekanan darah sistolik", sebutan: kata("sistolik systolic"), pelengkap: kata("tekanan td tensi"), satuan: "mmHg", baca: dari("td", (v) => v.tdSistolik) },
  { nama: "Tekanan darah diastolik", sebutan: kata("diastolik diastolic"), pelengkap: kata("tekanan td tensi"), satuan: "mmHg", baca: dari("td", (v) => v.tdDiastolik) },
  { nama: "MAP", sebutan: kata("map"), pelengkap: kata("mean arterial pressure tekanan arteri rata"), satuan: "mmHg", baca: (vital) => mapTerkini(vital) ?? { nilai: null } },
  { nama: "Nadi", sebutan: kata("nadi jantung hr"), pelengkap: kata("denyut detak laju frekuensi"), satuan: "x/menit", baca: dari("nadi", (v) => v.nadi) },
  { nama: "Laju napas", sebutan: kata("napas nafas respirasi rr"), pelengkap: kata("laju frekuensi"), satuan: "x/menit", baca: dari("respirasi", (v) => v.respirasi) },
  { nama: "Suhu", sebutan: kata("suhu temperatur"), pelengkap: kata("tubuh badan"), satuan: "°C", baca: dari("suhu", (v) => v.suhu) },
  { nama: "SpO2", sebutan: kata("spo2 saturasi"), pelengkap: kata("oksigen o2"), satuan: "%", baca: dari("spo2", (v) => v.spo2) },
];

function satuanBaku(satuan: string, nama: ReadonlySet<string>): string {
  const rapi = satuan.normalize("NFKC").toLowerCase().replace(/[\s^°]/g, "").replace(/^x(?=10)/, "").replaceAll("μ", "u").replace(/^mcg/, "ug");
  if (/^(x|kali|denyut)?\/(menit|mnt)$|^bpm$/.test(rapi)) return "/menit";
  if (rapi === "meq/l" && [...nama].some((k) => BERMUATAN_SATU.has(k))) return "mmol/l";
  return nama.has(rapi) ? "" : rapi;
}

const inti = (nama: ReadonlySet<string>): string[] => [...nama].filter((k) => !KETERANGAN.has(k));

function namaCocok(dicari: ReadonlySet<string>, hasil: ReadonlySet<string>): boolean {
  const perlu = inti(dicari);
  return perlu.length > 0 && perlu.every((k) => hasil.has(k)) && inti(hasil).every((k) => dicari.has(k) || SAAT_AMBIL.has(k));
}

const dariVital = (vital: VitalTerkini | null, dicari: ReadonlySet<string>): HasilPasien[] =>
  VITAL.filter(({ sebutan, pelengkap }) => [...sebutan].some((k) => dicari.has(k)) && inti(dicari).every((k) => sebutan.has(k) || pelengkap.has(k)))
    .flatMap(({ nama, satuan, baca }) => {
      const { nilai, waktu } = vital ? baca(vital) : { nilai: null };
      return nilai === null || !waktu ? [] : [{ asal: "Tanda vital" as const, nama, satuan, nilai: String(nilai), waktu, spesimen: null }];
    });

export function hasilTerakhir(
  parameter: readonly ParameterDicari[], { lab, vital }: { lab: readonly HasilPasien[]; vital: VitalTerkini | null },
): HasilTerakhirDTO[] {
  return parameter.flatMap(({ id, nama, satuan }) => {
    const dicari = kata(nama);
    const baku = satuanBaku(satuan, dicari);
    const [terbaru] = [...dariVital(vital, dicari), ...lab.filter((h) => namaCocok(dicari, kata(`${h.nama} ${h.spesimen ?? ""}`)))]
      .filter((h) => !baku || satuanBaku(h.satuan, kata(h.nama)) !== "")
      .sort((a, b) => b.waktu.localeCompare(a.waktu));
    if (!terbaru) return [];
    const { asal, nama: namaHasil, satuan: satuanHasil, nilai, waktu } = terbaru;
    return [{ parameter: id, asal, nama: namaHasil, satuan: satuanHasil, nilai, waktu, satuanSama: satuanBaku(satuanHasil, kata(namaHasil)) === baku }];
  });
}

export function nilaiSama(a: string, b: string): boolean {
  const [x, y] = [angkaHasil(a), angkaHasil(b)];
  return x !== null && y !== null ? x === y : a.trim().toLowerCase() === b.trim().toLowerCase();
}

const sudahAda = ({ waktu }: HasilTerakhirDTO, pada: Date): boolean => Math.floor(Date.parse(waktu) / 60_000) <= Math.floor(pada.getTime() / 60_000);

export const sebutAsal = (nilai: readonly NilaiPantau[], hasil: readonly HasilTerakhirDTO[], pada: Date): NilaiPantau[] =>
  nilai.map(({ parameter, nilai: tertulis }) => {
    const sama = hasil.find((h) => h.parameter === parameter && h.satuanSama && sudahAda(h, pada) && nilaiSama(h.nilai, tertulis));
    return { parameter, nilai: tertulis, ...(sama && { asal: sama.asal, diperiksa: sama.waktu }) };
  });
