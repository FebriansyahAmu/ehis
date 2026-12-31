import { ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";

export const keluarIntensif = (dariKelas: string | null, keKelas: string | null): dariKelas is JenisIntensif =>
  ruangIntensif(dariKelas) && dariKelas !== keKelas && (!ruangIntensif(keKelas) || keKelas === "HCU");

const MALAM = { mulai: 19, selesai: 7 };

export const perluAlasanMalam = (dariKelas: string | null, keKelas: string | null, jam: number): boolean =>
  ruangIntensif(dariKelas) && !ruangIntensif(keKelas) && (jam >= MALAM.mulai || jam < MALAM.selesai);

export const JENIS_ALAT = ["Terapi", "Ventilator"] as const;
export type JenisAlat = (typeof JENIS_ALAT)[number];
export type JenisAcuan = "Obat" | JenisAlat;

export const SEBUTAN_SYARAT = {
  penilaian: "Penilaian keluar",
  obat: "Obat",
  alat: "Infus dan alat",
  lembar: "Lembar transfer",
} as const;
export type KunciSyarat = keyof typeof SEBUTAN_SYARAT;

export interface Syarat {
  kunci: KunciSyarat;
  selesai: boolean;
  wajib: boolean;
  ket: string;
}

interface PenilaianKeluar {
  memenuhi: boolean | null;
  dokter: string;
  disetujuiAt: Date | null;
  createdAt: Date;
}

interface Diputuskan {
  nama: string;
  dilanjutkan: boolean;
}

export interface KeadaanKeluar {
  kriteriaBerlaku: boolean;
  penilaian: PenilaianKeluar | null;
  obat: readonly Diputuskan[];
  alat: readonly Diputuskan[];
  diputuskanAt: Date | null;
  pindah: { lembarDiisiAt: Date | null } | null;
}

const JAM_MS = 3_600_000;
export const JAM_BERLAKU_PENILAIAN = 24;

const penilaianLewat = ({ createdAt }: PenilaianKeluar, kini: Date): boolean => kini.getTime() - createdAt.getTime() > JAM_BERLAKU_PENILAIAN * JAM_MS;

export const siapKeluar = (penilaian: PenilaianKeluar | null): penilaian is PenilaianKeluar & { disetujuiAt: Date } =>
  !!penilaian?.memenuhi && penilaian.disetujuiAt !== null;

function syaratPenilaian({ kriteriaBerlaku: wajib, penilaian }: KeadaanKeluar, kini: Date): Syarat {
  const belum = (ket: string): Syarat => ({ kunci: "penilaian", selesai: false, wajib, ket });
  if (!penilaian) return belum(wajib ? "Belum dinilai" : "Belum dinilai. Tidak menahan pasien, karena kriterianya masih Draf");
  if (!penilaian.memenuhi) return belum("Dinilai belum siap keluar");
  if (!siapKeluar(penilaian)) return belum(`Menunggu konfirmasi ${penilaian.dokter}`);
  if (penilaianLewat(penilaian, kini)) return belum(`Penilaiannya sudah lewat ${JAM_BERLAKU_PENILAIAN} jam, nilai ulang`);
  return { kunci: "penilaian", selesai: true, wajib, ket: `Siap keluar, disetujui ${penilaian.dokter}` };
}

const MAKS_DISEBUT = 3;

export function sebutBelumDiputuskan(nama: readonly string[]): string {
  const lainnya = nama.length - MAKS_DISEBUT;
  return `${nama.slice(0, MAKS_DISEBUT).join(", ")}${lainnya > 0 ? `, dan ${lainnya} lainnya` : ""} belum diputuskan`;
}

function syaratDaftar(kunci: "obat" | "alat", daftar: readonly Diputuskan[], sebutan: string): Syarat {
  const belum = daftar.filter((d) => !d.dilanjutkan).map((d) => d.nama);
  const lengkap = daftar.length > 0 ? `${daftar.length} ${sebutan} dilanjutkan` : `Tidak ada ${sebutan} yang berjalan`;
  return { kunci, selesai: belum.length === 0, wajib: true, ket: belum.length > 0 ? sebutBelumDiputuskan(belum) : lengkap };
}

function syaratLembar({ pindah, diputuskanAt }: KeadaanKeluar): Syarat {
  const belum = (ket: string): Syarat => ({ kunci: "lembar", selesai: false, wajib: true, ket });
  if (!pindah) return belum("Diisi sesudah tujuannya dipilih");
  if (!pindah.lembarDiisiAt) return belum("Belum diisi");
  if (diputuskanAt && diputuskanAt > pindah.lembarDiisiAt) return belum("Diisi sebelum obat dan infusnya diputuskan, periksa lalu simpan lagi");
  return { kunci: "lembar", selesai: true, wajib: true, ket: "Sudah diisi" };
}

export const susunSyarat = (keadaan: KeadaanKeluar, kini: Date): Syarat[] => [
  syaratPenilaian(keadaan, kini),
  syaratDaftar("obat", keadaan.obat, "obat"),
  syaratDaftar("alat", keadaan.alat, "infus atau alat"),
  syaratLembar(keadaan),
];

export const kekurangan = (syarat: readonly Syarat[]): Syarat[] => syarat.filter((s) => s.wajib && !s.selesai);

export const tulisKekurangan = (kurang: readonly Syarat[]): string => kurang.map(({ kunci, ket }) => `${SEBUTAN_SYARAT[kunci]}: ${ket}`).join(". ");
