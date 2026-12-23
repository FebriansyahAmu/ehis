import { AKSI_PANGGIL } from "@/lib/antrean/aturan/alur";
import { awalHari, hariIni, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { nomorBerlaku, nomorDatang } from "@/lib/antrean/nomorAntrean";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hitungPerPoli, hitungStatus } from "@/lib/dal/antrean/antreanDal";
import { listPoliAktif } from "@/lib/dal/antrean/pengaturanDal";
import {
  findPanggilan,
  listPanggilan,
  listPanggilanPoli,
  type PanggilanEntity,
  type PanggilanPoliEntity,
} from "@/lib/dal/antrean/riwayatDal";
import { listPraktikPoli } from "@/lib/dal/master/jadwalDokterDal";
import { Errors } from "@/lib/errors/appError";
import type {
  DisplayDTO,
  IsiDisplay,
  JadwalDisplayDTO,
  PanggilanDTO,
  PoliDisplayDTO,
} from "@/lib/schemas/antrean/display";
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
const TAMPIL_LINTAS_POLI = 24;

export interface IsiPoli {
  panggilan: { poliId: string; panggilan: PanggilanDTO }[];
  menunggu: ReadonlyMap<string, number>;
}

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
      nomor: tahap === "Admisi" ? nomorDatang(p.antrean) : nomorBerlaku(p.antrean),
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

function toPanggilanPoli(p: PanggilanPoliEntity): IsiPoli["panggilan"] {
  const { antrean } = p;
  if (!antrean?.poliId) return [];
  const { poliId, pasien, dokter } = antrean;
  return toPanggilan(p, "Poli", p.panggilanKe).map((panggilan) => ({
    poliId,
    panggilan: {
      ...panggilan,
      pasien: pasien?.nama,
      dokter: dokter ? namaTampilPegawai(dokter.pegawai) : undefined,
    },
  }));
}

export function pilihPoli({ panggilan, menunggu }: IsiPoli, poliIds: readonly string[]): IsiDisplay {
  const tampil = (id: string) => poliIds.length === 0 || poliIds.includes(id);
  const jumlah = [...menunggu].reduce((n, [id, orang]) => (tampil(id) ? n + orang : n), 0);
  return {
    panggilan: panggilan
      .filter((p) => tampil(p.poliId))
      .slice(0, TAMPIL_LINTAS_POLI)
      .map((p) => p.panggilan),
    menunggu: { Admisi: 0, Poli: jumlah, Farmasi: 0 },
  };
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

  async function isiPoli(): Promise<IsiPoli> {
    const kini = clock.now();
    const [menunggu, riwayat] = await Promise.all([
      hitungPerPoli(tanggalDb(hariIni(kini)), MENUNGGU.Poli),
      listPanggilanPoli(awalHari(kini), TAMPIL_PER_TAHAP),
    ]);
    return { panggilan: riwayat.flatMap(toPanggilanPoli), menunggu };
  }

  async function tampil(): Promise<DisplayDTO> {
    return { waktu: clock.now().toISOString(), ...(await isi()) };
  }

  async function tampilPoli(poliIds: readonly string[]): Promise<DisplayDTO> {
    return { waktu: clock.now().toISOString(), ...pilihPoli(await isiPoli(), poliIds) };
  }

  async function daftarPoli(): Promise<PoliDisplayDTO[]> {
    return (await listPoliAktif()).map(({ id, kode, location }) => ({ id, kode, nama: location.nama }));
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
      poliId: j.location.antreanPoli?.id ?? null,
      poli: j.location.nama,
      poliKode: j.location.antreanPoli?.kode ?? "",
      slots: j.slots.map(({ id, hari, jamMulai, jamSelesai }) => ({ id, hari, jamMulai, jamSelesai })),
    }));
  }

  return { isi, isiPoli, tampil, tampilPoli, daftarPoli, panggilan, jadwal };
}

export const displayService = makeDisplayService();
