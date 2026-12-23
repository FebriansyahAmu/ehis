import { hariLokal } from "@/lib/antrean/aturan/hari";
import { praktikPada, type BarisPraktik } from "@/lib/antrean/display/jadwalDisplay";
import { kapasitasPoli, sedangPraktik } from "@/lib/antrean/kapasitas";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { STATUS_GUGUR } from "@/lib/schemas/antrean/nilai";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { penunggu } from "./menunggu";

export type PraktikPoli =
  | { keadaan: "berlangsung"; dokter: number; sampai: string }
  | { keadaan: "akan"; mulai: string }
  | { keadaan: "selesai"; sampai: string }
  | { keadaan: "tidakAda" };

export interface PoliHariIni {
  locationId: string;
  nama: string;
  menunggu: number;
  dilayani: number;
  terlama: number | null;
  terpakai: number;
  kuota: number;
  praktik: PraktikPoli | null;
}

const URUT_PRAKTIK: readonly PraktikPoli["keadaan"][] = ["berlangsung", "akan", "selesai", "tidakAda"];
const urutPraktik = ({ praktik }: PoliHariIni): number =>
  praktik ? URUT_PRAKTIK.indexOf(praktik.keadaan) : URUT_PRAKTIK.length;

const jamTerakhir = (baris: readonly BarisPraktik[]): string =>
  baris.reduce((t, b) => (b.jamSelesai > t ? b.jamSelesai : t), "");

function praktikPoli(jadwal: readonly JadwalDokterDTO[], sekarang: Date): PraktikPoli {
  const baris = praktikPada(
    jadwal
      .filter(sedangPraktik)
      .map(({ dokter, poli, slots }) => ({ dokter: dokter.nama, poli: poli.nama, poliKode: poli.kode ?? "", slots })),
    sekarang,
    sekarang,
  );
  const berlangsung = baris.filter((b) => b.status === "berlangsung");
  if (berlangsung.length > 0) {
    return { keadaan: "berlangsung", dokter: berlangsung.length, sampai: jamTerakhir(berlangsung) };
  }
  const akan = baris.find((b) => b.status === "akan");
  if (akan) return { keadaan: "akan", mulai: akan.jamMulai };
  return baris.length > 0 ? { keadaan: "selesai", sampai: jamTerakhir(baris) } : { keadaan: "tidakAda" };
}

export function poliHariIni(
  daftar: readonly AntreanDTO[],
  jadwal: readonly JadwalDokterDTO[] | null,
  sekarang: Date,
): PoliHariIni[] {
  const kapasitas = kapasitasPoli(jadwal ?? [], hariLokal(sekarang)).filter((k) => k.kode !== null && k.sesi > 0);
  const kuota = new Map(kapasitas.map((k) => [k.locationId, k.kuotaJkn + k.kuotaNonJkn]));
  const berlaku = daftar.filter((a) => !STATUS_GUGUR.includes(a.status));
  const nama = new Map(kapasitas.map((k) => [k.locationId, k.nama]));
  for (const { poli } of berlaku) if (poli) nama.set(poli.locationId, poli.nama);

  return [...nama]
    .map(([locationId, namaPoli]): PoliHariIni => {
      const milik = berlaku.filter((a) => a.poli?.locationId === locationId);
      const menunggu = penunggu(milik, sekarang.getTime()).filter((p) => p.titik === "poli");
      return {
        locationId,
        nama: namaPoli,
        menunggu: menunggu.length,
        dilayani: milik.filter((a) => a.status === "DilayaniPoli").length,
        terlama: menunggu[0]?.menit ?? null,
        terpakai: milik.length,
        kuota: kuota.get(locationId) ?? 0,
        praktik: jadwal && praktikPoli(jadwal.filter((j) => j.poli.locationId === locationId), sekarang),
      };
    })
    .sort(
      (a, b) =>
        b.menunggu - a.menunggu || urutPraktik(a) - urutPraktik(b) || a.nama.localeCompare(b.nama, "id"),
    );
}
