import { menungguMasuk, mintaMasukLagi, siapMenjawab } from "./masukLagi";

const KUNCI_SEGAR = "ehis.sesi-segar";
const KUNCI_GILIRAN = "ehis.sesi";
const UMUR_WAJAR_MS = 20 * 60_000;
const JEDA_PERIKSA_MS = 30_000;
const JEDA_PASTIKAN_MS = [0, 300, 900] as const;
const TANDA_AKTIF = ["pointerdown", "pointermove", "keydown", "focus"] as const;

type HasilSegar = "segar" | "habis" | "gagal";

function pakaiSimpanan<T>(kerjakan: (simpanan: Storage) => T): T | null {
  try {
    return kerjakan(localStorage);
  } catch {
    return null;
  }
}

const terakhirSegar = (): number => Number(pakaiSimpanan((s) => s.getItem(KUNCI_SEGAR))) || 0;

export const catatSegar = (): void => void pakaiSimpanan((s) => s.setItem(KUNCI_SEGAR, String(Date.now())));
export const lupakanSegar = (): void => void pakaiSimpanan((s) => s.removeItem(KUNCI_SEGAR));

const minta = (method: "GET" | "POST", jalur: string): Promise<Response> =>
  fetch(`/api/v1/auth/${jalur}`, {
    method,
    headers: { Accept: "application/json" },
    credentials: "same-origin",
    cache: "no-store",
  });

const bacaHasil = ({ ok, status }: Response): HasilSegar => (ok ? "segar" : status === 401 ? "habis" : "gagal");

async function pastikanSesi(): Promise<HasilSegar> {
  let hasil: HasilSegar = "habis";
  for (const jeda of JEDA_PASTIKAN_MS) {
    if (hasil !== "habis") break;
    await new Promise((lanjut) => setTimeout(lanjut, jeda));
    hasil = bacaHasil(await minta("GET", "me"));
  }
  return hasil;
}

async function mintaSegar(): Promise<HasilSegar> {
  try {
    const jawaban = await minta("POST", "refresh");
    const digantiTabLain = jawaban.status === 409;
    const hasil = digantiTabLain ? await pastikanSesi() : bacaHasil(jawaban);
    if (hasil === "segar") catatSegar();
    return hasil;
  } catch {
    return "gagal";
  }
}

async function bergiliran(kerjakan: () => Promise<HasilSegar>): Promise<HasilSegar> {
  return navigator.locks ? navigator.locks.request(KUNCI_GILIRAN, kerjakan) : kerjakan();
}

let berjalan: Promise<HasilSegar> | null = null;

function segarkan(sejak: number): Promise<HasilSegar> {
  berjalan ??= bergiliran(async () => (terakhirSegar() > sejak ? "segar" : mintaSegar())).finally(() => {
    berjalan = null;
  });
  return berjalan;
}

export async function pulihkanSesi(sejak: number, signal?: AbortSignal): Promise<boolean> {
  const hasil = menungguMasuk() ? "habis" : await segarkan(sejak);
  return hasil === "habis" ? mintaMasukLagi(signal) : hasil === "segar";
}

export const segarkanDiam = async (sejak: number): Promise<boolean> => !menungguMasuk() && (await segarkan(sejak)) === "segar";

export function jagaSesi(): () => void {
  const berhentiMenjawab = siapMenjawab();
  let diperiksa = 0;

  const periksa = () => {
    const kini = Date.now();
    if (kini - diperiksa < JEDA_PERIKSA_MS) return;
    diperiksa = kini;
    const batas = kini - UMUR_WAJAR_MS;
    if (terakhirSegar() <= batas) void pulihkanSesi(batas);
  };

  TANDA_AKTIF.forEach((tanda) => window.addEventListener(tanda, periksa, { passive: true, capture: true }));
  return () => {
    berhentiMenjawab();
    TANDA_AKTIF.forEach((tanda) => window.removeEventListener(tanda, periksa, { capture: true }));
  };
}
