import { systemClock, type Clock } from "@/lib/core/clock";
import { dengarkanAntrean } from "@/lib/dal/antrean/siaranDal";
import { Errors } from "@/lib/errors/appError";
import type { DisplayDTO, IsiDisplay } from "@/lib/schemas/antrean/display";
import { displayService } from "./displayService";

const MAKS_LAYAR = 100;
const JEDA_GABUNG_MS = 100;
const SEGARKAN_MS = 60_000;

type Penerima = (data: string) => void;

interface Deps {
  clock?: Clock;
  ambil?: () => Promise<IsiDisplay>;
  dengarkan?: typeof dengarkanAntrean;
}

export function makeSiaranDisplay(deps: Deps = {}) {
  const { clock = systemClock, ambil = displayService.isi, dengarkan = dengarkanAntrean } = deps;
  const layar = new Set<Penerima>();
  let isi: IsiDisplay | null = null;
  let memuat = false;
  let adaPerubahan = false;
  let gabung: ReturnType<typeof setTimeout> | undefined;
  let berhenti = () => {};

  const pesan = (data: IsiDisplay) =>
    JSON.stringify({ waktu: clock.now().toISOString(), ...data } satisfies DisplayDTO);

  function sebarkan(baru: IsiDisplay) {
    if (layar.size === 0 || JSON.stringify(baru) === JSON.stringify(isi)) return;
    isi = baru;
    const data = pesan(baru);
    for (const kirim of [...layar]) kirim(data);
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

  function langganan(kirim: Penerima): () => void {
    if (layar.size >= MAKS_LAYAR) throw Errors.rateLimited("Terlalu banyak layar yang tersambung");
    layar.add(kirim);
    if (layar.size === 1) mulai();
    else if (isi) kirim(pesan(isi));
    return () => {
      if (layar.delete(kirim) && layar.size === 0) berhenti();
    };
  }

  return { langganan };
}

export const siaranDisplay = makeSiaranDisplay();
