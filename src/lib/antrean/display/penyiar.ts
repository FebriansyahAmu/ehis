export function makePenyiar<T>(
  siarkan: (item: T, signal: AbortSignal) => Promise<void>,
  onKini: (item: T | null) => void,
) {
  let antrean: T[] = [];
  let kendali: AbortController | null = null;

  async function jalankan() {
    const milik = new AbortController();
    kendali = milik;
    while (kendali === milik && antrean.length > 0) {
      const [item, ...sisa] = antrean;
      antrean = sisa;
      onKini(item);
      try {
        await siarkan(item, milik.signal);
      } catch (e) {
        console.error("[display] pengumuman gagal:", e);
      }
    }
    if (kendali !== milik) return;
    kendali = null;
    onKini(null);
  }

  return {
    antre(baru: readonly T[]) {
      if (baru.length === 0) return;
      antrean = [...antrean, ...baru];
      if (!kendali) void jalankan();
    },
    hentikan() {
      antrean = [];
      if (!kendali) return;
      kendali.abort();
      kendali = null;
      onKini(null);
    },
  };
}
