import { Ban, Check, PackageX, Pause, type LucideIcon } from "lucide-react";
import { konfirmasiPetugasMar, listVerifikatorMar } from "@/lib/api/mar/mar";
import { adalahUuid } from "@/lib/core/uuid";
import type { ResepRIItem } from "@/lib/data";
import { menitDari, rentangShift, type Dinas } from "@/lib/mar/jadwalMar";
import { tahapFarmasi } from "@/lib/resep/henti";
import { belumDikonfirmasi } from "@/lib/resep/instruksi";
import { hariKe, tahapDurasi } from "@/lib/resep/obatBerjalan";
import type { AkhirObatDTO, KonfirmasiDosisInput, MarObatDTO, MarStatus } from "@/lib/schemas/mar/mar";
import type { BuktiPetugasDTO, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";

export const STATUS_MAR: Record<MarStatus, { label: string; ikon: LucideIcon; cls: string }> = {
  Diberikan: { label: "Diberikan", ikon: Check, cls: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  Ditunda: { label: "Ditunda", ikon: Pause, cls: "bg-amber-50 text-amber-900 ring-amber-200" },
  Ditolak: { label: "Ditolak", ikon: Ban, cls: "bg-rose-50 text-rose-800 ring-rose-200" },
  TidakTersedia: { label: "Stok habis", ikon: PackageX, cls: "bg-slate-100 text-slate-700 ring-slate-200" },
};

const HAM = [
  "morfin", "heparin", "warfarin", "norepinefrin", "norepinephrine",
  "epinefrin", "dobutamin", "dobutamine", "isdn", "nitrogliserin",
  "kcl", "kalium klorid", "insulin", "oksitosin", "magnesium sulfat",
];

const obatHam = (nama: string): boolean => HAM.some((kata) => nama.toLowerCase().includes(kata));

export const obatContoh = (item: ResepRIItem): MarObatDTO => ({
  id: item.id,
  resepId: "",
  kodeObat: item.kodeObat,
  namaObat: item.namaObat,
  dosis: item.dosis,
  rute: item.rute,
  signa: item.signa,
  satuan: "unit",
  narkotika: false,
  durasiHari: 0,
  dipesan: "",
  statusResep: "Selesai",
  diserahkan: "",
  isHAM: obatHam(item.namaObat),
  instruksi: [],
});

const PETUGAS_CONTOH: PetugasPilihanDTO = { pegawaiId: "contoh", nama: "Perawat contoh", profesi: "Perawat", diRuangan: true };
const BERLAKU_CONTOH_MS = 600_000;

export const muatVerifikator = async (kunjunganId: string, signal: AbortSignal): Promise<PetugasPilihanDTO[]> =>
  adalahUuid(kunjunganId) ? listVerifikatorMar(kunjunganId, signal) : [PETUGAS_CONTOH];

export const konfirmasiVerifikator = async (kunjunganId: string, input: KonfirmasiDosisInput): Promise<BuktiPetugasDTO> =>
  adalahUuid(kunjunganId)
    ? konfirmasiPetugasMar(kunjunganId, input)
    : { ...PETUGAS_CONTOH, bukti: "contoh", sampai: new Date(Date.now() + BERLAKU_CONTOH_MS).toISOString() };

const tanggalUtc = (tanggal: string) => new Date(`${tanggal.slice(0, 10)}T00:00Z`);
const HARI = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const PENDEK = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });

export const tulisHari = (tanggal: string): string => HARI.format(tanggalUtc(tanggal));
export const tulisTanggal = (tanggal: string): string => PENDEK.format(tanggalUtc(tanggal));
export const tulisWaktu = (waktu: string): string => `${tulisHari(waktu)} ${waktu.slice(11)}`;

const SEBAB: Record<AkhirObatDTO["sebab"], string> = {
  Dihentikan: "Dihentikan",
  Dikembalikan: "Resepnya dikembalikan Farmasi",
  Dibatalkan: "Resepnya dibatalkan",
  LewatDurasi: "Berhenti otomatis karena lama pemberiannya habis",
};

export const tulisAkhir = ({ pada, sebab, oleh, alasan }: AkhirObatDTO): string =>
  [`${SEBAB[sebab]} ${tulisWaktu(pada)}`, oleh && `oleh ${oleh}`, alasan && `(${alasan})`].filter(Boolean).join(" ");

export const berakhirDiShift = ({ akhir }: MarObatDTO, dinas: Dinas): boolean => !!akhir && akhir.pada <= rentangShift(dinas).akhir;

export interface KeteranganObat {
  teks: string;
  awas: boolean;
}

function keteranganBatas({ batas, dipesan }: MarObatDTO, kini: string): KeteranganObat[] {
  const tahap = tahapDurasi(batas?.sampai, Date.parse(kini));
  if (!batas || tahap === "berjalan") return [];
  const teks = tahap === "segera"
    ? `${batas.otomatis ? "Berhenti otomatis" : "Habis"} ${tulisWaktu(batas.sampai)}. Tanyakan ke dokter bila masih diperlukan`
    : `Hari ke-${hariKe(menitDari(kini) - menitDari(dipesan))}, resepnya hanya sampai ${tulisWaktu(batas.sampai)}`;
  return [{ teks, awas: true }];
}

const keteranganInstruksi = ({ instruksi }: MarObatDTO): KeteranganObat[] =>
  instruksi.filter(belumDikonfirmasi).map(({ jenis, sumber, dokter }) => ({
    teks: `${jenis === "Henti" ? "Penghentian" : "Perpanjangan"} dari ${dokter} (${sumber.toLowerCase()}) belum dikonfirmasi dokternya`,
    awas: false,
  }));

export function keteranganObat(
  obat: MarObatDTO, { dinas, kini, ganda }: { dinas: Dinas; kini: string; ganda: ReadonlySet<string> },
): KeteranganObat[] {
  if (obat.akhir) {
    return berakhirDiShift(obat, dinas) ? [{ teks: tulisAkhir(obat.akhir), awas: obat.akhir.sebab === "LewatDurasi" }, ...keteranganInstruksi(obat)] : [];
  }
  return [
    ...(obat.diserahkan === undefined ? [{ teks: tahapFarmasi(obat.statusResep), awas: false }] : []),
    ...keteranganBatas(obat, kini),
    ...keteranganInstruksi(obat),
    ...(ganda.has(obat.kodeObat) ? [{ teks: "Ada di dua resep yang masih berjalan. Pastikan ke dokter sebelum memberi keduanya", awas: true }] : []),
  ];
}
