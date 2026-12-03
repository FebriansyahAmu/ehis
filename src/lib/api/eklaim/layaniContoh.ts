// Peniru jeda jaringan + pembatalan untuk klien API E-Klaim selama backend belum ada. Mengembalikan SALINAN
// (structuredClone) supaya komponen tidak pernah memutasi store data contoh. Dibuang bersama dataContoh.

export function layani<T>(kerja: () => T, signal?: AbortSignal, jedaMs = 260): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Dibatalkan", "AbortError"));
    const t = setTimeout(() => {
      try {
        resolve(structuredClone(kerja()));
      } catch (e) {
        reject(e);
      }
    }, jedaMs);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Dibatalkan", "AbortError"));
    });
  });
}
