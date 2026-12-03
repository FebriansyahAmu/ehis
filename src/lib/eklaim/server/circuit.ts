import "server-only";

/**
 * Circuit breaker konektor E-Klaim (EKL-R10). Gagal TRANSPORT beruntun ≥ AMBANG → TERBUKA selama
 * JEDA (tolak cepat, antrean ditahan, UI menampilkan "terputus") → setengah-terbuka (1 percobaan) →
 * tertutup bila sukses. Galat bisnis E20xx TIDAK dihitung — server menjawab, berarti tersambung.
 *
 * In-memory per proses (globalThis, tahan HMR). Multi-instance → Redis (seam sama, pola FHIR).
 */

const AMBANG = 4;
const JEDA_MS = 30_000;

interface Sirkuit {
  gagal: number;
  terbukaAt: number;
}

const g = globalThis as unknown as { __ehisEklaimSirkuit?: Map<string, Sirkuit> };
const peta: Map<string, Sirkuit> = (g.__ehisEklaimSirkuit ??= new Map());

function ambil(target: string): Sirkuit {
  let s = peta.get(target);
  if (!s) {
    s = { gagal: 0, terbukaAt: 0 };
    peta.set(target, s);
  }
  return s;
}

export type StatusSirkuit = "tertutup" | "terbuka" | "setengah";

export function statusSirkuit(target: string): StatusSirkuit {
  const s = ambil(target);
  if (s.gagal < AMBANG) return "tertutup";
  return Date.now() - s.terbukaAt < JEDA_MS ? "terbuka" : "setengah";
}

export function sirkuitMengizinkan(target: string): boolean {
  return statusSirkuit(target) !== "terbuka";
}

export function catatSukses(target: string): void {
  const s = ambil(target);
  s.gagal = 0;
  s.terbukaAt = 0;
}

export function catatGagalTransport(target: string): void {
  const s = ambil(target);
  s.gagal += 1;
  if (s.gagal >= AMBANG) s.terbukaAt = Date.now();
}

/** Reset (test / sesudah kunci diganti). */
export function resetSirkuit(): void {
  peta.clear();
}
