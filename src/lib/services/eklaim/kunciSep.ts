import "server-only";

/**
 * Kunci per No. SEP (EKL-R4): panggilan tulis ke E-Klaim untuk SEP yang sama dijalankan berurutan —
 * mencegah dua koder memicu `new_claim`/`set_claim_data` bersamaan. In-process (globalThis); deployment
 * multi-instance → advisory lock Postgres / Redis lewat seam yang sama.
 */

const g = globalThis as unknown as { __ehisEklaimKunciSep?: Map<string, Promise<unknown>> };
const antrean: Map<string, Promise<unknown>> = (g.__ehisEklaimKunciSep ??= new Map());

export async function denganKunciSep<T>(noSep: string, kerja: () => Promise<T>): Promise<T> {
  const sebelum = antrean.get(noSep) ?? Promise.resolve();
  const giliran = sebelum.catch(() => undefined).then(kerja);
  antrean.set(noSep, giliran);
  try {
    return await giliran;
  } finally {
    if (antrean.get(noSep) === giliran) antrean.delete(noSep);
  }
}
