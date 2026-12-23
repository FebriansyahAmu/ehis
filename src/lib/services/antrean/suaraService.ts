import { panggilanContoh, teksUcapan } from "@/lib/antrean/display/panggilan";
import type { SuaraQuery } from "@/lib/schemas/antrean/display";
import { ucapkan as ucapkanPiper } from "@/lib/suara/piper";
import { displayService } from "./displayService";

const MAKS_TERSIMPAN = 48;

interface Deps {
  ucapkan?: (teks: string) => Promise<Uint8Array>;
  panggilan?: typeof displayService.panggilan;
}

export function makeSuaraService({ ucapkan = ucapkanPiper, panggilan = displayService.panggilan }: Deps = {}) {
  const tersimpan = new Map<string, Promise<Uint8Array>>();

  function suaraUntuk(teks: string): Promise<Uint8Array> {
    const suara =
      tersimpan.get(teks) ??
      ucapkan(teks).catch((e: unknown) => {
        tersimpan.delete(teks);
        throw e;
      });
    tersimpan.delete(teks);
    tersimpan.set(teks, suara);
    const [terlama] = tersimpan.keys();
    if (tersimpan.size > MAKS_TERSIMPAN) tersimpan.delete(terlama);
    return suara;
  }

  async function bacakan({ panggilan: id, contoh }: SuaraQuery): Promise<Uint8Array> {
    return suaraUntuk(teksUcapan(id ? await panggilan(id) : panggilanContoh(contoh)));
  }

  return { bacakan };
}

export const suaraService = makeSuaraService();
