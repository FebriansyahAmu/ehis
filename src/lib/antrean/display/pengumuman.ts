import { getSuaraPanggilan } from "@/lib/api/antrean/display";
import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { ID_CONTOH, teksUcapan } from "./panggilan";
import { makePengeras } from "./pengeras";
import { makePenyiar } from "./penyiar";
import { bacakanPeramban } from "./suaraPeramban";

const BEL = "/ringtone/bell-antrian.mp3";
const BATAS_SUARA_MS = 10_000;

export type SumberSuara = "server" | "peramban" | "bel";

export interface KeadaanPengumuman {
  kini: PanggilanDTO | null;
  sumber: SumberSuara | null;
  terkunci: boolean;
}

export const KEADAAN_AWAL: KeadaanPengumuman = { kini: null, sumber: null, terkunci: false };

async function unduhBel(): Promise<ArrayBuffer> {
  const jawaban = await fetch(BEL);
  if (!jawaban.ok) throw new Error(`bel tidak bisa dimuat (${jawaban.status})`);
  return jawaban.arrayBuffer();
}

export function makePengumuman() {
  const pendengar = new Set<() => void>();
  let keadaan = KEADAAN_AWAL;
  let bel: AudioBuffer | null = null;

  function ubah(patch: Partial<KeadaanPengumuman>) {
    keadaan = { ...keadaan, ...patch };
    pendengar.forEach((p) => p());
  }

  const pengeras = makePengeras((terkunci) => ubah({ terkunci }));

  async function muatBel(): Promise<AudioBuffer | null> {
    try {
      bel ??= await pengeras.urai(await unduhBel());
    } catch (e) {
      console.error("[display] bel gagal dimuat:", e);
    }
    return bel;
  }

  async function muatSuara({ id, tahap }: PanggilanDTO): Promise<AudioBuffer | null> {
    try {
      const suara = id === ID_CONTOH ? { contoh: tahap } : { panggilan: id };
      return await pengeras.urai(await getSuaraPanggilan(suara, AbortSignal.timeout(BATAS_SUARA_MS)));
    } catch {
      return null;
    }
  }

  async function siarkan(panggilan: PanggilanDTO, signal: AbortSignal) {
    if (!(await pengeras.nyalakan())) return;
    const suara = muatSuara(panggilan);
    const isiBel = await muatBel();
    if (isiBel) await pengeras.putar(isiBel, signal);
    const isi = await suara;
    if (signal.aborted) return;
    if (isi) {
      ubah({ sumber: "server" });
      return pengeras.putar(isi, signal);
    }
    const terbaca = await bacakanPeramban(teksUcapan(panggilan), signal);
    if (!signal.aborted) ubah({ sumber: terbaca ? "peramban" : "bel" });
  }

  const penyiar = makePenyiar(siarkan, (kini) => ubah({ kini }));

  return {
    umumkan: penyiar.antre,
    keadaan: () => keadaan,
    nyalakan() {
      void pengeras.nyalakan();
      void muatBel();
    },
    matikan() {
      penyiar.hentikan();
      pengeras.matikan();
    },
    langganan(cb: () => void) {
      pendengar.add(cb);
      return () => {
        pendengar.delete(cb);
      };
    },
  };
}
