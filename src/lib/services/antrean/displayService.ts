import { AKSI_PANGGIL } from "@/lib/antrean/aturan/alur";
import { awalHari, hariIni, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hitungStatus } from "@/lib/dal/antrean/antreanDal";
import { findPanggilan, listPanggilan, type PanggilanEntity } from "@/lib/dal/antrean/riwayatDal";
import { listPraktikPoli } from "@/lib/dal/master/jadwalDokterDal";
import { Errors } from "@/lib/errors/appError";
import type { DisplayDTO, IsiDisplay, JadwalDisplayDTO, PanggilanDTO } from "@/lib/schemas/antrean/display";
import { TahapPanggil, type StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { namaTampilPegawai } from "@/lib/services/actorName";

const MENUNGGU: Record<TahapPanggil, StatusAntrean> = {
  Admisi: "MenungguAdmisi",
  Poli: "MenungguPoli",
  Farmasi: "MenungguFarmasi",
};
const DIPANGGIL: Record<TahapPanggil, StatusAntrean> = {
  Admisi: "DipanggilAdmisi",
  Poli: "DipanggilPoli",
  Farmasi: "DipanggilFarmasi",
};
const DIBACA_PER_TAHAP = 60;
const TAMPIL_PER_TAHAP = 12;

function tujuan({ loket, antrean }: PanggilanEntity, tahap: TahapPanggil): string {
  if (tahap === "Farmasi") return "Farmasi";
  if (tahap === "Admisi") return loket?.nama ?? "Loket pendaftaran";
  return antrean?.poli?.location.nama ?? "Poliklinik";
}

function toPanggilan(p: PanggilanEntity, tahap: TahapPanggil, panggilanKe: number): PanggilanDTO[] {
  if (!p.antrean) return [];
  return [
    {
      id: p.id,
      nomor: formatNomor(p.antrean.awalan, p.antrean.angka),
      tahap,
      tujuan: tujuan(p, tahap),
      poli: tahap === "Admisi" ? (p.antrean.poli?.location.nama ?? null) : null,
      panggilanKe,
      masihDipanggil: p.antrean.status === DIPANGGIL[tahap],
      dipanggilAt: p.waktu.toISOString(),
    },
  ];
}

function terakhirPerNomor(riwayat: PanggilanEntity[], tahap: TahapPanggil): PanggilanDTO[] {
  const perNomor = Map.groupBy(riwayat, (p) => p.antrean?.id);
  return [...perNomor.values()]
    .slice(0, TAMPIL_PER_TAHAP)
    .flatMap((panggilan) => toPanggilan(panggilan[0], tahap, panggilan.length));
}

export function makeDisplayService(deps: { clock?: Clock } = {}) {
  const clock = deps.clock ?? systemClock;

  async function isi(): Promise<IsiDisplay> {
    const kini = clock.now();
    const [jumlah, ...riwayat] = await Promise.all([
      hitungStatus(tanggalDb(hariIni(kini)), Object.values(MENUNGGU)),
      ...TahapPanggil.options.map((t) => listPanggilan(AKSI_PANGGIL[t], awalHari(kini), DIBACA_PER_TAHAP)),
    ]);
    const menunggu = (t: TahapPanggil) => jumlah.get(MENUNGGU[t]) ?? 0;
    return {
      panggilan: TahapPanggil.options.flatMap((t, i) => terakhirPerNomor(riwayat[i], t)),
      menunggu: { Admisi: menunggu("Admisi"), Poli: menunggu("Poli"), Farmasi: menunggu("Farmasi") },
    };
  }

  async function tampil(): Promise<DisplayDTO> {
    return { waktu: clock.now().toISOString(), ...(await isi()) };
  }

  async function panggilan(id: string): Promise<PanggilanDTO> {
    const p = await findPanggilan(id, Object.values(AKSI_PANGGIL), awalHari(clock.now()));
    const tahap = TahapPanggil.options.find((t) => AKSI_PANGGIL[t] === p?.aksi);
    const [hasil] = p && tahap ? toPanggilan(p, tahap, 1) : [];
    if (!hasil) throw Errors.notFound("Panggilan tidak ditemukan");
    return hasil;
  }

  async function jadwal(): Promise<JadwalDisplayDTO[]> {
    return (await listPraktikPoli()).map((j) => ({
      dokter: namaTampilPegawai(j.dokter.pegawai),
      poli: j.location.nama,
      poliKode: j.location.antreanPoli?.kode ?? "",
      slots: j.slots.map(({ id, hari, jamMulai, jamSelesai }) => ({ id, hari, jamMulai, jamSelesai })),
    }));
  }

  return { isi, tampil, panggilan, jadwal };
}

export const displayService = makeDisplayService();
