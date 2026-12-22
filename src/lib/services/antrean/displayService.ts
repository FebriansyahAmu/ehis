import { AKSI_PANGGIL } from "@/lib/antrean/aturan/alur";
import { hariIni, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hitungStatus } from "@/lib/dal/antrean/antreanDal";
import { listPanggilan, type PanggilanEntity } from "@/lib/dal/antrean/riwayatDal";
import type { DisplayDTO, DisplayQuery, PanggilanDTO } from "@/lib/schemas/antrean/display";
import { TahapPanggil, type StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { rsStartOfDay } from "@/lib/time/rsTime";

const MENUNGGU: Record<TahapPanggil, StatusAntrean> = {
  Admisi: "MenungguAdmisi",
  Poli: "MenungguPoli",
  Farmasi: "MenungguFarmasi",
};
const RIWAYAT_DIBACA = 100;

const tahapDari = (aksi: string): TahapPanggil =>
  TahapPanggil.options.find((t) => AKSI_PANGGIL[t] === aksi) ?? "Admisi";

function tujuan(p: PanggilanEntity, tahap: TahapPanggil): string {
  if (tahap === "Farmasi") return "Farmasi";
  return (tahap === "Admisi" ? p.loket?.nama : p.antrean?.poli?.location.nama) ?? "";
}

function toPanggilan(p: PanggilanEntity): PanggilanDTO[] {
  if (!p.antrean) return [];
  const tahap = tahapDari(p.aksi);
  return [
    {
      id: p.id,
      nomor: formatNomor(p.antrean.awalan, p.antrean.angka),
      tahap,
      tujuan: tujuan(p, tahap),
      panggilanKe: p.antrean.panggilanKe,
      dipanggilAt: p.waktu.toISOString(),
    },
  ];
}

export function makeDisplayService(deps: { clock?: Clock } = {}) {
  const clock = deps.clock ?? systemClock;

  async function tampil({ tahap, limit }: DisplayQuery): Promise<DisplayDTO> {
    const kini = clock.now();
    const tanggal = hariIni(kini);
    const dipilih = tahap ? [tahap] : TahapPanggil.options;
    const [panggilan, jumlah] = await Promise.all([
      listPanggilan(dipilih.map((t) => AKSI_PANGGIL[t]), rsStartOfDay(tanggal) ?? kini, RIWAYAT_DIBACA),
      hitungStatus(tanggalDb(tanggal), dipilih.map((t) => MENUNGGU[t])),
    ]);
    const terbaru = new Map<string, PanggilanDTO>();
    for (const p of panggilan.flatMap(toPanggilan)) {
      const kunci = `${p.tahap}:${p.nomor}`;
      if (!terbaru.has(kunci)) terbaru.set(kunci, p);
    }
    return {
      waktu: kini.toISOString(),
      panggilan: [...terbaru.values()].slice(0, limit),
      menunggu: dipilih.map((t) => ({ tahap: t, jumlah: jumlah.get(MENUNGGU[t]) ?? 0 })),
    };
  }

  return { tampil };
}

export const displayService = makeDisplayService();
