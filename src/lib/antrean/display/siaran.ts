import { bukaSiaranDisplay, getDisplay } from "@/lib/api/antrean/display";
import type { DisplayDTO } from "@/lib/schemas/antrean/display";

const BATAS_AMBIL_MS = 15_000;
const BATAS_HENING_MS = 50_000;
const JEDA_AWAL_MS = 1_000;
const JEDA_MAKS_MS = 10_000;

export interface PenerimaSiaran {
  onIsi: (isi: DisplayDTO) => void;
  onPutus: (galat: unknown) => void;
}

interface Deps {
  ambil?: (signal: AbortSignal) => Promise<DisplayDTO>;
  buka?: () => Pick<EventTarget, "addEventListener"> & Pick<EventSource, "close">;
}

export function sambungkanSiaran({ onIsi, onPutus }: PenerimaSiaran, deps: Deps = {}): () => void {
  const { ambil = getDisplay, buka = bukaSiaranDisplay } = deps;
  let aktif = true;
  let gagal = 0;
  let jadwal: ReturnType<typeof setTimeout> | undefined;
  let putuskan = () => {};

  function cobaLagi() {
    putuskan();
    clearTimeout(jadwal);
    if (!aktif) return;
    jadwal = setTimeout(() => void sambung(), Math.min(JEDA_AWAL_MS * 2 ** gagal, JEDA_MAKS_MS));
    gagal += 1;
  }

  function pantauHening() {
    clearTimeout(jadwal);
    jadwal = setTimeout(cobaLagi, BATAS_HENING_MS);
  }

  function dengarkan() {
    const aliran = buka();
    let terbuka = true;
    putuskan = () => {
      terbuka = false;
      aliran.close();
    };
    const hidup = () => {
      gagal = 0;
      pantauHening();
    };
    aliran.addEventListener("detak", hidup);
    aliran.addEventListener("display", (e) => {
      hidup();
      onIsi(JSON.parse((e as MessageEvent<string>).data) as DisplayDTO);
    });
    aliran.addEventListener("error", () => {
      if (terbuka) cobaLagi();
    });
    pantauHening();
  }

  async function sambung() {
    try {
      const isi = await ambil(AbortSignal.timeout(BATAS_AMBIL_MS));
      if (!aktif) return;
      onIsi(isi);
    } catch (e) {
      if (!aktif) return;
      if (gagal > 0) onPutus(e);
      cobaLagi();
      return;
    }
    dengarkan();
  }

  void sambung();

  return () => {
    aktif = false;
    clearTimeout(jadwal);
    putuskan();
  };
}
