import { hitungUmur } from "@/lib/pasien/usia";
import type { KunciUkur, TandaVital } from "./parameter";

export const KELOMPOK_UMUR = ["neonatus", "bayi", "anak", "dewasa"] as const;
export type KelompokUmur = (typeof KELOMPOK_UMUR)[number];

const HARI_NEONATUS = 28;
const TAHUN_DEWASA = 18;

export const SEBUTAN_KELOMPOK: Record<KelompokUmur, string> = {
  neonatus: "bayi baru lahir",
  bayi: "bayi",
  anak: "anak",
  dewasa: "dewasa",
};

export function kelompokUmur(tanggalLahir: string | null | undefined, hari: string): KelompokUmur | null {
  const umur = hitungUmur(tanggalLahir, hari);
  if (!umur) return null;
  if (umur.hari <= HARI_NEONATUS) return "neonatus";
  if (umur.tahun < 1) return "bayi";
  return umur.tahun < TAHUN_DEWASA ? "anak" : "dewasa";
}

export type UkuranBerbatas = KunciUkur | "mapArteri" | "beratBadan" | "tinggiBadan";
export type Rentang = readonly [bawah: number, atas: number];
type UkuranAlat = "tdSistolik" | "tdDiastolik" | "mapArteri" | "nadi" | "respirasi" | "suhu" | "spo2";

const TETAP: Record<Exclude<UkuranBerbatas, UkuranAlat>, Rentang> = {
  gcsEye: [1, 4],
  gcsVerbal: [1, 5],
  gcsMotor: [1, 6],
  skalaNyeri: [0, 10],
  beratBadan: [0.3, 500],
  tinggiBadan: [20, 300],
};

const MUNGKIN: Record<KelompokUmur, Record<UkuranAlat, Rentang>> = {
  neonatus: { tdSistolik: [15, 150], tdDiastolik: [5, 110], mapArteri: [10, 120], nadi: [0, 320], respirasi: [0, 150], suhu: [25, 43], spo2: [10, 100] },
  bayi: { tdSistolik: [20, 180], tdDiastolik: [10, 120], mapArteri: [10, 150], nadi: [0, 320], respirasi: [0, 150], suhu: [20, 45], spo2: [10, 100] },
  anak: { tdSistolik: [30, 240], tdDiastolik: [10, 160], mapArteri: [15, 200], nadi: [0, 300], respirasi: [0, 120], suhu: [20, 45], spo2: [10, 100] },
  dewasa: { tdSistolik: [30, 300], tdDiastolik: [10, 200], mapArteri: [10, 250], nadi: [0, 300], respirasi: [0, 80], suhu: [20, 45], spo2: [10, 100] },
};

const LAZIM: Record<KelompokUmur, Record<UkuranAlat, Rentang>> = {
  neonatus: { tdSistolik: [30, 110], tdDiastolik: [15, 80], mapArteri: [20, 90], nadi: [70, 220], respirasi: [15, 100], suhu: [34, 40], spo2: [60, 100] },
  bayi: { tdSistolik: [50, 130], tdDiastolik: [25, 90], mapArteri: [30, 110], nadi: [70, 220], respirasi: [15, 90], suhu: [34, 41], spo2: [60, 100] },
  anak: { tdSistolik: [60, 190], tdDiastolik: [30, 120], mapArteri: [35, 150], nadi: [40, 210], respirasi: [8, 70], suhu: [33, 41.5], spo2: [60, 100] },
  dewasa: { tdSistolik: [60, 240], tdDiastolik: [30, 140], mapArteri: [40, 180], nadi: [30, 200], respirasi: [6, 50], suhu: [33, 41.5], spo2: [60, 100] },
};

const TERLEBAR = Object.fromEntries(
  (Object.keys(MUNGKIN.dewasa) as UkuranAlat[]).map((u) => [u, [
    Math.min(...KELOMPOK_UMUR.map((k) => MUNGKIN[k][u][0])),
    Math.max(...KELOMPOK_UMUR.map((k) => MUNGKIN[k][u][1])),
  ]]),
) as unknown as Record<UkuranAlat, Rentang>;

const dariAlat = (ukuran: UkuranBerbatas): ukuran is UkuranAlat => !(ukuran in TETAP);

export const BATAS_TERLEBAR: Record<UkuranBerbatas, Rentang> = { ...TETAP, ...TERLEBAR };

export const batasUkuran = (ukuran: UkuranBerbatas, kelompok: KelompokUmur | null): Rentang =>
  kelompok && dariAlat(ukuran) ? MUNGKIN[kelompok][ukuran] : BATAS_TERLEBAR[ukuran];

export const NAMA_UKURAN: Record<UkuranBerbatas, string> = {
  tdSistolik: "Sistolik",
  tdDiastolik: "Diastolik",
  mapArteri: "MAP arteri",
  nadi: "Nadi",
  respirasi: "Laju napas",
  suhu: "Suhu",
  spo2: "SpO₂",
  gcsEye: "GCS mata",
  gcsVerbal: "GCS verbal",
  gcsMotor: "GCS motorik",
  skalaNyeri: "Skala nyeri",
  beratBadan: "Berat badan",
  tinggiBadan: "Tinggi badan",
};

const BERDESIMAL: readonly UkuranBerbatas[] = ["suhu", "beratBadan", "tinggiBadan"];
const angka = (n: number): string => String(n).replace(".", ",");

export function galatUkuran(ukuran: UkuranBerbatas, nilai: number, kelompok: KelompokUmur | null): string | null {
  const nama = NAMA_UKURAN[ukuran];
  if (!BERDESIMAL.includes(ukuran) && !Number.isInteger(nilai)) return `${nama} harus bilangan bulat`;
  const [bawah, atas] = batasUkuran(ukuran, kelompok);
  if (nilai >= bawah && nilai <= atas) return null;
  const untuk = kelompok && dariAlat(ukuran) ? ` untuk ${SEBUTAN_KELOMPOK[kelompok]}` : "";
  return `${nama}${untuk} ${angka(bawah)} sampai ${angka(atas)}`;
}

export type ArahNilai = "Rendah" | "Tinggi";

export const arahDari = (nilai: number, [bawah, atas]: Rentang): ArahNilai | null => (nilai < bawah ? "Rendah" : nilai > atas ? "Tinggi" : null);

export const arahJarang = (ukuran: UkuranAlat, nilai: number, kelompok: KelompokUmur): ArahNilai | null => arahDari(nilai, LAZIM[kelompok][ukuran]);

export const perluDicek = (ukuran: UkuranBerbatas, nilai: number, kelompok: KelompokUmur | null): boolean =>
  kelompok !== null && dariAlat(ukuran) && arahJarang(ukuran, nilai, kelompok) !== null;

export type GalatUkuran = Partial<Record<UkuranBerbatas, string>>;

export function galatTandaVital(vital: TandaVital, kelompok: KelompokUmur | null): GalatUkuran {
  const galat: GalatUkuran = {};
  for (const ukuran of Object.keys(NAMA_UKURAN) as UkuranBerbatas[]) {
    const nilai = vital[ukuran];
    const pesan = nilai === null || nilai === undefined ? null : galatUkuran(ukuran, nilai, kelompok);
    if (pesan) galat[ukuran] = pesan;
  }
  const { tdSistolik, tdDiastolik } = vital;
  if (tdDiastolik !== null && tdSistolik === null) galat.tdSistolik ??= "Isi sistolik";
  if (tdDiastolik !== null && tdSistolik !== null && tdDiastolik >= tdSistolik) galat.tdDiastolik ??= "Diastolik harus di bawah sistolik";
  return galat;
}
