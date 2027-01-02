import { angkaVital, bacaUkuran, type UkuranTampil } from "@/lib/vital/bacaan";
import type { KelompokUmur } from "@/lib/vital/batas";
import { hitungNews2, type TingkatNews2 } from "@/lib/vital/news2";
import type { Pengukuran, StatusKesadaran } from "@/lib/vital/parameter";
import { BATAS_TAB, peringatanVital, type Tingkat } from "@/lib/vital/peringatan";
import { luarSasaran, type Sasaran, type UkuranSasaran } from "@/lib/intensif/rencana/sasaran";
import { mapDari } from "@/lib/vital/tekanan";
import {
  ARTI_RASS, BAGIAN_CPOT, LABEL_ALASAN_PANTAU, LABEL_IRAMA, LABEL_REAKSI, SKALA_CPOT, iramaGawat, tulisRass, type IsiPantau, type NilaiCpot, type Pupil,
} from "./isi";
import { cpotNyeri, hasilCam, pupilJanggal, skalaDewasa, totalCpot } from "./nilai";
import { berosilasi, LABEL_MODE, tekananDorong, type AngkaVentilator, type EpisodeVentilator } from "./ventilator";

export interface Acuan {
  kelompok: KelompokUmur | null;
  umurTahun: number | null;
  beratPrediksi?: number | null;
}

export type PengukuranPantau = Pengukuran & { pantau: IsiPantau | null; sasaran?: Sasaran };

export interface Sel {
  nilai: string | null;
  tanda: string | null;
  arti: string | null;
  tidakDinilai: string | null;
  tingkat: Tingkat;
}

const KOSONG: Sel = { nilai: null, tanda: null, arti: null, tidakDinilai: null, tingkat: "kosong" };

const berisi = (nilai: string, isi: Partial<Sel> = {}): Sel => ({ ...KOSONG, tingkat: "netral", ...isi, nilai });
const angka = (nilai: number | null | undefined): Sel => (nilai == null ? KOSONG : berisi(String(nilai)));

function denganSasaran(sel: Sel, ukuran: UkuranSasaran, nilai: number | null, sasaran: Sasaran | undefined): Sel {
  const luar = luarSasaran(ukuran, nilai, sasaran);
  return luar ? { ...sel, tingkat: luar.tingkat, arti: [luar.ket, sel.arti].filter(Boolean).join(". ") } : sel;
}

function hitunganBersasaran(sel: Sel, hitungan: string, ukuran: UkuranSasaran, nilai: number, sasaran: Sasaran | undefined): Sel {
  const luar = luarSasaran(ukuran, nilai, sasaran);
  return luar ? { ...sel, tingkat: luar.tingkat, arti: `${hitungan}, ${luar.ket.charAt(0).toLowerCase()}${luar.ket.slice(1)}` } : { ...sel, arti: hitungan };
}

function dariVital(ukuran: UkuranTampil) {
  return (p: PengukuranPantau, { kelompok }: Acuan): Sel => {
    const { nilai, rinci, alasan } = bacaUkuran(ukuran, p);
    if (nilai === null) return { ...KOSONG, tidakDinilai: alasan };
    const { tingkat, arah } = peringatanVital(ukuran, p, BATAS_TAB, kelompok);
    return berisi(nilai, { tingkat, arti: arah ?? (ukuran === "td" ? null : rinci) });
  };
}

function bacaSpo2(p: PengukuranPantau): Sel {
  const { nilai, alasan } = bacaUkuran("spo2", p);
  if (nilai === null) return { ...KOSONG, tidakDinilai: alasan };
  return denganSasaran(berisi(nilai), "spo2", p.vitalSigns.spo2, p.sasaran);
}

const KESADARAN_SINGKAT: Record<StatusKesadaran, string> = {
  Compos_Mentis: "CM", Apatis: "Apatis", Somnolen: "Somnolen", Sopor: "Sopor", Koma: "Koma",
};

function bacaKesadaran(p: PengukuranPantau, acuan: Acuan): Sel {
  const sel = dariVital("kesadaran")(p, acuan);
  return p.statusKesadaran ? { ...sel, nilai: KESADARAN_SINGKAT[p.statusKesadaran], arti: sel.nilai } : sel;
}

function bacaMap({ vitalSigns, sasaran }: PengukuranPantau): Sel {
  const map = mapDari(vitalSigns);
  if (!map) return KOSONG;
  const asal = map.asal === "Arteri" ? { tanda: "A", arti: "Dari jalur arteri" } : { arti: "Terhitung dari tekanan darah" };
  return denganSasaran(berisi(String(map.nilai), asal), "map", map.nilai, sasaran);
}

function bacaIrama({ pantau }: PengukuranPantau): Sel {
  if (!pantau?.irama) return KOSONG;
  const { singkat, label } = LABEL_IRAMA[pantau.irama];
  return berisi(singkat, { arti: label, tingkat: iramaGawat(pantau.irama) ? "kritis" : "netral" });
}

function bacaFio2({ pantau }: PengukuranPantau): Sel {
  const sel = angka(pantau?.fio2);
  return pantau?.fio2Perkiraan ? { ...sel, tanda: "±", arti: "Perkiraan dari alat oksigennya" } : sel;
}

const tulisPupil = ({ ukuran, reaksi }: Pupil): string => `${ukuran ?? ""}${LABEL_REAKSI[reaksi].tanda}`;
const artiPupil = (sisi: string, pupil: Pupil | null): string | null =>
  pupil && `${sisi} ${[pupil.ukuran && `${pupil.ukuran} mm`, LABEL_REAKSI[pupil.reaksi].label.toLowerCase()].filter(Boolean).join(", ")}`;

function bacaPupil({ pantau }: PengukuranPantau): Sel {
  const { pupilKanan: kanan = null, pupilKiri: kiri = null } = pantau ?? {};
  if (!kanan && !kiri) return KOSONG;
  const janggal = pupilJanggal(kanan, kiri);
  return berisi([kanan, kiri].map((p) => (p ? tulisPupil(p) : "·")).join(" "), {
    arti: [artiPupil("Kanan", kanan), artiPupil("kiri", kiri), janggal?.toLowerCase()].filter(Boolean).join("; "),
    tingkat: janggal ? "waspada" : "netral",
  });
}

function bacaRass({ pantau, sasaran }: PengukuranPantau): Sel {
  if (!pantau) return KOSONG;
  const { rass, tidakDinilai: { rass: alasan } } = pantau;
  if (rass === null) return { ...KOSONG, tidakDinilai: alasan ? LABEL_ALASAN_PANTAU[alasan] : null };
  return denganSasaran(berisi(tulisRass(rass), { arti: ARTI_RASS[rass] }), "rass", rass, sasaran);
}

const rincianCpot = (cpot: NilaiCpot): string => BAGIAN_CPOT.map((b) => `${SKALA_CPOT[b].judul.toLowerCase()} ${cpot[b]}`).join(", ");

function bacaNyeri(p: PengukuranPantau, acuan: Acuan): Sel {
  const cpot = p.pantau?.cpot;
  if (!cpot) return dariVital("skalaNyeri")(p, acuan);
  const total = totalCpot(cpot);
  return berisi(`CPOT ${total}`, { arti: `CPOT ${total} dari 8: ${rincianCpot(cpot)}`, tingkat: cpotNyeri(total) ? "waspada" : "normal" });
}

function bacaCam({ pantau }: PengukuranPantau): Sel {
  const hasil = pantau && hasilCam(pantau.rass, pantau.cam);
  if (hasil) return berisi(hasil, { arti: hasil === "Positif" ? "Delirium" : "Tidak delirium", tingkat: hasil === "Positif" ? "waspada" : "normal" });
  const alasan = pantau?.tidakDinilai.cam;
  return { ...KOSONG, tidakDinilai: alasan ? LABEL_ALASAN_PANTAU[alasan] : null };
}

const bacaVentilator = (ukuran: AngkaVentilator) => ({ pantau }: PengukuranPantau): Sel => {
  const nilai = angkaVital(pantau?.ventilator?.[ukuran]);
  return nilai === null ? KOSONG : berisi(nilai);
};

function bacaMode({ pantau }: PengukuranPantau): Sel {
  if (!pantau?.ventilator) return KOSONG;
  const { singkat, label } = LABEL_MODE[pantau.ventilator.mode];
  return berisi(singkat, { arti: label });
}

function bacaTidal(p: PengukuranPantau, { beratPrediksi }: Acuan): Sel {
  const sel = bacaVentilator("ventTidal")(p);
  const tidal = p.pantau?.ventilator?.ventTidal;
  if (!tidal) return sel;
  if (!beratPrediksi) return p.sasaran?.tidal ? { ...sel, arti: "Belum bisa dibandingkan dengan sasaran, tinggi badannya belum diukur" } : sel;
  const perKg = Math.round((tidal / beratPrediksi) * 10) / 10;
  return hitunganBersasaran(sel, `${angkaVital(perKg)} mL per kg berat prediksi`, "tidal", perKg, p.sasaran);
}

function bacaPlato(p: PengukuranPantau): Sel {
  const sel = bacaVentilator("ventPlato")(p);
  const dorong = p.pantau?.ventilator ? tekananDorong(p.pantau.ventilator) : null;
  return dorong === null ? sel : hitunganBersasaran(sel, `Tekanan dorong ${dorong}`, "dorong", dorong, p.sasaran);
}

const TINGKAT_NEWS2: Record<TingkatNews2, Tingkat> = { rendah: "normal", sedang: "waspada", tinggi: "kritis" };

function bacaNews2(p: PengukuranPantau, { umurTahun }: Acuan): Sel {
  const hasil = hitungNews2(p, umurTahun);
  if (hasil.keadaan === "anak") return KOSONG;
  if (hasil.keadaan === "kurang") return { ...KOSONG, arti: `Belum bisa dihitung, kurang ${hasil.kurang.join(", ")}` };
  return berisi(String(hasil.skor), { arti: `Risiko ${hasil.tingkat}`, tingkat: TINGKAT_NEWS2[hasil.tingkat] });
}

export interface ParameterPantau {
  kunci: string;
  label: string;
  satuan: string;
  baca: (pengukuran: PengukuranPantau, acuan: Acuan) => Sel;
  hanyaDewasa?: true;
  ventilasi?: "biasa" | "osilasi";
}

export interface KelompokPantau {
  judul: string;
  parameter: readonly ParameterPantau[];
  hanyaVentilator?: true;
}

const MAP: ParameterPantau = { kunci: "map", label: "MAP", satuan: "mmHg", baca: bacaMap };
const IRAMA: ParameterPantau = { kunci: "irama", label: "Irama", satuan: "", baca: bacaIrama };
const CVP: ParameterPantau = { kunci: "cvp", label: "CVP", satuan: "mmHg", baca: ({ pantau }) => angka(pantau?.cvp) };
const FIO2: ParameterPantau = { kunci: "fio2", label: "FiO₂", satuan: "%", baca: bacaFio2 };
const ETCO2: ParameterPantau = { kunci: "etco2", label: "EtCO₂", satuan: "mmHg", baca: ({ pantau }) => angka(pantau?.etco2) };
const RASS: ParameterPantau = { kunci: "rass", label: "RASS", satuan: "", baca: bacaRass, hanyaDewasa: true };
const PUPIL: ParameterPantau = { kunci: "pupil", label: "Pupil kanan kiri", satuan: "", baca: bacaPupil };
const NYERI: ParameterPantau = { kunci: "nyeri", label: "Nyeri", satuan: "", baca: bacaNyeri };
const CAM: ParameterPantau = { kunci: "cam", label: "CAM-ICU", satuan: "", baca: bacaCam, hanyaDewasa: true };
const NEWS2: ParameterPantau = { kunci: "news2", label: "NEWS2", satuan: "", baca: bacaNews2, hanyaDewasa: true };

const VENTILATOR: readonly ParameterPantau[] = [
  { kunci: "ventMode", label: "Mode", satuan: "", baca: bacaMode },
  { kunci: "ventTidal", label: "Volume tidal", satuan: "mL", baca: bacaTidal, ventilasi: "biasa" },
  { kunci: "ventLaju", label: "Laju ventilator", satuan: "x/mnt", baca: bacaVentilator("ventLaju"), ventilasi: "biasa" },
  { kunci: "ventTekanan", label: "Di atas PEEP", satuan: "cmH₂O", baca: bacaVentilator("ventTekanan"), ventilasi: "biasa" },
  { kunci: "ventPeep", label: "PEEP", satuan: "cmH₂O", baca: bacaVentilator("ventPeep"), ventilasi: "biasa" },
  { kunci: "ventPuncak", label: "Tekanan puncak", satuan: "cmH₂O", baca: bacaVentilator("ventPuncak"), ventilasi: "biasa" },
  { kunci: "ventPlato", label: "Tekanan plato", satuan: "cmH₂O", baca: bacaPlato, ventilasi: "biasa" },
  { kunci: "ventFrekuensi", label: "Frekuensi osilasi", satuan: "Hz", baca: bacaVentilator("ventFrekuensi"), ventilasi: "osilasi" },
  { kunci: "ventAmplitudo", label: "Amplitudo", satuan: "cmH₂O", baca: bacaVentilator("ventAmplitudo"), ventilasi: "osilasi" },
  { kunci: "ventRerata", label: "Tekanan rata-rata", satuan: "cmH₂O", baca: bacaVentilator("ventRerata"), ventilasi: "osilasi" },
];

const KELOMPOK: readonly KelompokPantau[] = [
  {
    judul: "Sirkulasi",
    parameter: [
      { kunci: "td", label: "Tekanan darah", satuan: "mmHg", baca: dariVital("td") }, MAP,
      { kunci: "nadi", label: "Nadi", satuan: "x/mnt", baca: dariVital("nadi") }, IRAMA, CVP,
    ],
  },
  {
    judul: "Pernapasan",
    parameter: [
      { kunci: "respirasi", label: "Laju napas", satuan: "x/mnt", baca: dariVital("respirasi") },
      { kunci: "spo2", label: "SpO₂", satuan: "%", baca: bacaSpo2 }, FIO2, ETCO2,
    ],
  },
  { judul: "Ventilator", parameter: VENTILATOR, hanyaVentilator: true },
  {
    judul: "Kesadaran dan nyeri",
    parameter: [
      { kunci: "gcs", label: "GCS", satuan: "", baca: dariVital("gcs") },
      { kunci: "kesadaran", label: "Kesadaran", satuan: "", baca: bacaKesadaran }, RASS, PUPIL, NYERI, CAM,
    ],
  },
  { judul: "Suhu dan skor", parameter: [{ kunci: "suhu", label: "Suhu", satuan: "°C", baca: dariVital("suhu") }, NEWS2] },
];

export const kelompokPantau = ({ kelompok }: Acuan): KelompokPantau[] =>
  KELOMPOK.map(({ parameter, ...lain }) => ({ ...lain, parameter: parameter.filter((p) => !p.hanyaDewasa || skalaDewasa(kelompok)) }));

interface BahanKelompok {
  acuan: Acuan;
  baris: readonly PengukuranPantau[];
  ventilator: { episode: readonly EpisodeVentilator[] };
  mulaiAt: string;
  akhirAt: string;
}

export function kelompokLembar({ acuan, baris, ventilator: { episode }, mulaiAt, akhirAt }: BahanKelompok): KelompokPantau[] {
  const mode = baris.flatMap(({ pantau }) => pantau?.ventilator?.mode ?? []);
  const berventilator = mode.length > 0 || episode.some((satu) => satu.mulaiAt < akhirAt && (satu.selesaiAt === null || satu.selesaiAt >= mulaiAt));
  const dipakai = { osilasi: mode.some(berosilasi), biasa: mode.length === 0 || !mode.every(berosilasi) };
  return kelompokPantau(acuan)
    .filter(({ hanyaVentilator }) => !hanyaVentilator || berventilator)
    .map(({ parameter, ...lain }) => ({ ...lain, parameter: parameter.filter(({ ventilasi }) => !ventilasi || dipakai[ventilasi]) }));
}

const TANPA_ACUAN: Acuan = { kelompok: null, umurTahun: null };

export function sebutPantau(pengukuran: PengukuranPantau): string | null {
  const arteri = pengukuran.vitalSigns.mapArteri !== undefined ? [MAP] : [];
  const cpot = pengukuran.pantau?.cpot ? [{ ...NYERI, label: "" }] : [];
  const isi = [...arteri, IRAMA, CVP, FIO2, ETCO2, ...VENTILATOR, RASS, PUPIL, ...cpot, CAM].flatMap(({ label, satuan, baca }) => {
    const { nilai } = baca(pengukuran, TANPA_ACUAN);
    return nilai === null ? [] : [[label, nilai, satuan].filter(Boolean).join(" ")];
  });
  return isi.join(", ") || null;
}

export const beratTinggi = ({ vitalSigns: { beratBadan, tinggiBadan } }: Pengukuran): string | null =>
  [beratBadan && `Berat ${angkaVital(beratBadan)} kg`, tinggiBadan && `Tinggi ${angkaVital(tinggiBadan)} cm`].filter(Boolean).join(", ") || null;
