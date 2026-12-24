import { AKSI_PANGGIL } from "@/lib/antrean/aturan/alur";
import { MENUNGGU_FARMASI } from "@/lib/antrean/aturan/layanan";
import { awalHari, hariIni, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { nomorBerlaku, nomorDatang, nomorDiPoli } from "@/lib/antrean/nomorAntrean";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hitungMengantre, hitungPerPoli } from "@/lib/dal/antrean/antreanDal";
import { listPoliDipakai } from "@/lib/dal/antrean/pengaturanDal";
import {
  findPanggilan,
  listPanggilan,
  listPanggilanBernama,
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

const MENUNGGU: Record<TahapPanggil, readonly StatusAntrean[]> = {
  Admisi: ["MenungguAdmisi"],
  Poli: ["MenungguPoli"],
  Farmasi: MENUNGGU_FARMASI,
};
const DIPANGGIL: Record<TahapPanggil, StatusAntrean> = {
  Admisi: "DipanggilAdmisi",
  Poli: "DipanggilPoli",
  Farmasi: "DipanggilFarmasi",
};
const NOMOR: Record<TahapPanggil, (a: NonNullable<PanggilanEntity["antrean"]>) => string> = {
  Admisi: nomorDatang,
  Poli: nomorDiPoli,
  Farmasi: nomorBerlaku,
};
const DIBACA_PER_TAHAP = 60;
const TAMPIL_PER_TAHAP = 12;
const DIBACA_FARMASI = 120;
const TAMPIL_LAYAR = 24;

export interface IsiPoli {
  panggilan: { poliId: string; panggilan: PanggilanDTO }[];
  menunggu: ReadonlyMap<string, number>;
}

function tujuan({ loket, antrean }: PanggilanEntity, tahap: TahapPanggil): string {
  if (tahap === "Farmasi") return loket?.nama ?? "Farmasi";
  if (tahap === "Admisi") return loket?.nama ?? "Loket pendaftaran";
  return antrean?.poli?.location.nama ?? "Poliklinik";
}

function toPanggilan(p: PanggilanEntity, tahap: TahapPanggil, panggilanKe: number): PanggilanDTO[] {
  if (!p.antrean) return [];
  return [
    {
      id: p.id,
      nomor: NOMOR[tahap](p.antrean),
      tahap,
      tujuan: tujuan(p, tahap),
      poli: tahap === "Admisi" ? (p.antrean.poli?.location.nama ?? null) : null,
      panggilanKe,
      masihDipanggil: p.antrean.status === DIPANGGIL[tahap],
      dipanggilAt: p.waktu.toISOString(),
    },
  ];
}

function terakhirPerNomor(riwayat: PanggilanEntity[], tahap: TahapPanggil, maks: number): PanggilanDTO[] {
  const perNomor = Map.groupBy(riwayat, (p) => p.antrean?.id);
  return [...perNomor.values()]
    .slice(0, maks)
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
      .slice(0, TAMPIL_LAYAR)
      .map((p) => p.panggilan),
    menunggu: { Admisi: 0, Poli: jumlah, Farmasi: 0 },
  };
}

export function makeDisplayService(deps: { clock?: Clock } = {}) {
  const clock = deps.clock ?? systemClock;

  async function hitungMenunggu(tahap: readonly TahapPanggil[]): Promise<IsiDisplay["menunggu"]> {
    const status = tahap.flatMap((t) => MENUNGGU[t]);
    const jumlah = await hitungMengantre(tanggalDb(hariIni(clock.now())), status);
    const di = (t: TahapPanggil) => MENUNGGU[t].reduce((n, s) => n + (jumlah.get(s) ?? 0), 0);
    return { Admisi: di("Admisi"), Poli: di("Poli"), Farmasi: di("Farmasi") };
  }

  async function isi(): Promise<IsiDisplay> {
    const sejak = awalHari(clock.now());
    const [menunggu, ...riwayat] = await Promise.all([
      hitungMenunggu(TahapPanggil.options),
      ...TahapPanggil.options.map((t) => listPanggilan(AKSI_PANGGIL[t], sejak, DIBACA_PER_TAHAP)),
    ]);
    return {
      panggilan: TahapPanggil.options.flatMap((t, i) => terakhirPerNomor(riwayat[i], t, TAMPIL_PER_TAHAP)),
      menunggu,
    };
  }

  async function isiFarmasi(): Promise<IsiDisplay> {
    const [menunggu, riwayat] = await Promise.all([
      hitungMenunggu(["Farmasi"]),
      listPanggilanBernama(AKSI_PANGGIL.Farmasi, awalHari(clock.now()), DIBACA_FARMASI),
    ]);
    const nama = new Map(riwayat.map((p) => [p.id, p.antrean?.pasien?.nama]));
    return {
      panggilan: terakhirPerNomor(riwayat, "Farmasi", TAMPIL_LAYAR).map((p) => ({ ...p, pasien: nama.get(p.id) })),
      menunggu,
    };
  }

  async function isiPoli(): Promise<IsiPoli> {
    const kini = clock.now();
    const [menunggu, riwayat] = await Promise.all([
      hitungPerPoli(tanggalDb(hariIni(kini)), "MenungguPoli"),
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

  async function tampilFarmasi(): Promise<DisplayDTO> {
    return { waktu: clock.now().toISOString(), ...(await isiFarmasi()) };
  }

  async function daftarPoli(): Promise<PoliDisplayDTO[]> {
    return (await listPoliDipakai()).map(({ id, kode, location }) => ({ id, kode, nama: location.nama }));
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

  return { isi, isiPoli, isiFarmasi, tampil, tampilPoli, tampilFarmasi, daftarPoli, panggilan, jadwal };
}

export const displayService = makeDisplayService();
