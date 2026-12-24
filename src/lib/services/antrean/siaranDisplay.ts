import { systemClock, type Clock } from "@/lib/core/clock";
import { dengarkanAntrean } from "@/lib/dal/antrean/siaranDal";
import { Errors } from "@/lib/errors/appError";
import type { DisplayDTO, IsiDisplay } from "@/lib/schemas/antrean/display";
import { displayService, type IsiFarmasi, type IsiPoli } from "./displayService";

const MAKS_LAYAR = 100;
const JEDA_GABUNG_MS = 100;
const SEGARKAN_MS = 60_000;

interface Layar<T> {
  pilih: (isi: T) => IsiDisplay;
  kirim: (data: string) => void;
  terakhir: string | null;
}

interface Deps<T> {
  ambil: () => Promise<T>;
  clock?: Clock;
  dengarkan?: typeof dengarkanAntrean;
}

export function makeSiaranDisplay<T>({ ambil, clock = systemClock, dengarkan = dengarkanAntrean }: Deps<T>) {
  const layar = new Set<Layar<T>>();
  let isi: T | null = null;
  let memuat = false;
  let adaPerubahan = false;
  let gabung: ReturnType<typeof setTimeout> | undefined;
  let berhenti = () => {};

  function perbarui(tujuan: Layar<T>, baru: T) {
    const dipilih = tujuan.pilih(baru);
    const sidik = JSON.stringify(dipilih);
    if (sidik === tujuan.terakhir) return;
    tujuan.terakhir = sidik;
    tujuan.kirim(JSON.stringify({ waktu: clock.now().toISOString(), ...dipilih } satisfies DisplayDTO));
  }

  function sebarkan(baru: T) {
    if (layar.size === 0) return;
    isi = baru;
    for (const tujuan of [...layar]) perbarui(tujuan, baru);
  }

  async function segarkan() {
    adaPerubahan = true;
    if (memuat) return;
    memuat = true;
    while (adaPerubahan && layar.size > 0) {
      adaPerubahan = false;
      try {
        sebarkan(await ambil());
      } catch (e) {
        console.error("[siaran] gagal memuat isi display:", (e as Error).message);
      }
    }
    memuat = false;
  }

  function jadwalkan() {
    gabung ??= setTimeout(() => {
      gabung = undefined;
      void segarkan();
    }, JEDA_GABUNG_MS);
  }

  function mulai() {
    const lepas = dengarkan({ onTersambung: jadwalkan, onPesan: jadwalkan });
    const berkala = setInterval(jadwalkan, SEGARKAN_MS);
    berhenti = () => {
      lepas();
      clearInterval(berkala);
      clearTimeout(gabung);
      gabung = undefined;
      isi = null;
    };
    void segarkan();
  }

  function langganan(kirim: Layar<T>["kirim"], pilih: Layar<T>["pilih"]): () => void {
    if (layar.size >= MAKS_LAYAR) throw Errors.rateLimited("Terlalu banyak layar yang tersambung");
    const baru: Layar<T> = { pilih, kirim, terakhir: null };
    layar.add(baru);
    if (layar.size === 1) mulai();
    else if (isi) perbarui(baru, isi);
    return () => {
      if (layar.delete(baru) && layar.size === 0) berhenti();
    };
  }

  return { langganan };
}

export const siaranDisplay = makeSiaranDisplay<IsiDisplay>({ ambil: displayService.isi });
export const siaranPoli = makeSiaranDisplay<IsiPoli>({ ambil: displayService.isiPoli });
export const siaranFarmasi = makeSiaranDisplay<IsiFarmasi>({ ambil: displayService.isiFarmasi });
