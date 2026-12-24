import { AKSI_PANGGIL } from "@/lib/antrean/aturan/alur";
import { posMelayani } from "@/lib/antrean/aturan/farmasi";
import { MENUNGGU_FARMASI } from "@/lib/antrean/aturan/layanan";
import { awalHari, hariIni, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { nomorBerlaku, nomorDatang, nomorDiPoli } from "@/lib/antrean/nomorAntrean";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hitungMengantre, hitungPerPoli, listResepMenunggu } from "@/lib/dal/antrean/antreanDal";
import { listPoliDipakai, listPosFarmasi } from "@/lib/dal/antrean/pengaturanDal";
import {
  findPanggilan,
  listPanggilan,
  listPanggilanFarmasi,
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
  TempatDisplayDTO,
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
const DIBACA_FARMASI = 240;
const TAMPIL_LAYAR = 24;

interface PanggilanDi {
  tempatId: string | null;
  panggilan: PanggilanDTO;
}

export interface IsiPoli {
  panggilan: PanggilanDi[];
  menunggu: ReadonlyMap<string, number>;
}

export interface IsiFarmasi {
  panggilan: PanggilanDi[];
  posPerPasien: readonly (readonly string[])[];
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

const terakhirPerNomor = <T extends PanggilanEntity>(riwayat: T[]): { terakhir: T; panggilanKe: number }[] =>
  [...Map.groupBy(riwayat, (p) => p.antrean?.id).values()].map((p) => ({ terakhir: p[0], panggilanKe: p.length }));

function toPanggilanPoli(p: PanggilanPoliEntity): IsiPoli["panggilan"] {
  const { antrean } = p;
  if (!antrean?.poliId) return [];
  const { poliId, pasien, dokter } = antrean;
  return toPanggilan(p, "Poli", p.panggilanKe).map((panggilan) => ({
    tempatId: poliId,
    panggilan: {
      ...panggilan,
      pasien: pasien?.nama,
      dokter: dokter ? namaTampilPegawai(dokter.pegawai) : undefined,
    },
  }));
}

const panggilanDi = (panggilan: readonly PanggilanDi[], dipilih: readonly string[]): PanggilanDTO[] =>
  panggilan
    .filter(({ tempatId }) => dipilih.length === 0 || (tempatId !== null && dipilih.includes(tempatId)))
    .slice(0, TAMPIL_LAYAR)
    .map((p) => p.panggilan);

export function pilihPoli({ panggilan, menunggu }: IsiPoli, poliIds: readonly string[]): IsiDisplay {
  const tampil = [...menunggu].filter(([id]) => poliIds.length === 0 || poliIds.includes(id));
  return {
    panggilan: panggilanDi(panggilan, poliIds),
    menunggu: { Admisi: 0, Poli: tampil.reduce((n, [, orang]) => n + orang, 0), Farmasi: 0 },
  };
}

export function pilihFarmasi({ panggilan, posPerPasien }: IsiFarmasi, posIds: readonly string[]): IsiDisplay {
  const tampil = posPerPasien.filter((pos) => posIds.length === 0 || pos.some((id) => posIds.includes(id)));
  return {
    panggilan: panggilanDi(panggilan, posIds),
    menunggu: { Admisi: 0, Poli: 0, Farmasi: tampil.length },
  };
}

export function makeDisplayService(deps: { clock?: Clock } = {}) {
  const clock = deps.clock ?? systemClock;

  async function hitungMenunggu(): Promise<IsiDisplay["menunggu"]> {
    const status = TahapPanggil.options.flatMap((t) => MENUNGGU[t]);
    const jumlah = await hitungMengantre(tanggalDb(hariIni(clock.now())), status);
    const di = (t: TahapPanggil) => MENUNGGU[t].reduce((n, s) => n + (jumlah.get(s) ?? 0), 0);
    return { Admisi: di("Admisi"), Poli: di("Poli"), Farmasi: di("Farmasi") };
  }

  async function isi(): Promise<IsiDisplay> {
    const sejak = awalHari(clock.now());
    const [menunggu, ...riwayat] = await Promise.all([
      hitungMenunggu(),
      ...TahapPanggil.options.map((t) => listPanggilan(AKSI_PANGGIL[t], sejak, DIBACA_PER_TAHAP)),
    ]);
    return {
      panggilan: TahapPanggil.options.flatMap((t, i) =>
        terakhirPerNomor(riwayat[i])
          .slice(0, TAMPIL_PER_TAHAP)
          .flatMap(({ terakhir, panggilanKe }) => toPanggilan(terakhir, t, panggilanKe)),
      ),
      menunggu,
    };
  }

  async function isiFarmasi(): Promise<IsiFarmasi> {
    const kini = clock.now();
    const [resepMenunggu, pos, riwayat] = await Promise.all([
      listResepMenunggu(tanggalDb(hariIni(kini))),
      listPosFarmasi(),
      listPanggilanFarmasi(awalHari(kini), DIBACA_FARMASI),
    ]);
    return {
      panggilan: terakhirPerNomor(riwayat).flatMap(({ terakhir, panggilanKe }) =>
        toPanggilan(terakhir, "Farmasi", panggilanKe).map((panggilan) => ({
          tempatId: terakhir.loket?.posId ?? null,
          panggilan: { ...panggilan, pasien: terakhir.antrean?.pasien?.nama },
        })),
      ),
      posPerPasien: resepMenunggu.map((resep) => posMelayani(resep, pos).map((p) => p.id)),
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

  async function tampilFarmasi(posIds: readonly string[]): Promise<DisplayDTO> {
    return { waktu: clock.now().toISOString(), ...pilihFarmasi(await isiFarmasi(), posIds) };
  }

  async function daftarPoli(): Promise<TempatDisplayDTO[]> {
    return (await listPoliDipakai()).map(({ id, kode, location }) => ({ id, nama: location.nama, ket: kode }));
  }

  async function daftarPosFarmasi(): Promise<TempatDisplayDTO[]> {
    return (await listPosFarmasi()).map(({ id, nama, namaDepo }) => ({ id, nama, ket: namaDepo.join(", ") || "Semua depo" }));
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

  return {
    isi,
    isiPoli,
    isiFarmasi,
    tampil,
    tampilPoli,
    tampilFarmasi,
    daftarPoli,
    daftarPosFarmasi,
    panggilan,
    jadwal,
  };
}

export const displayService = makeDisplayService();
