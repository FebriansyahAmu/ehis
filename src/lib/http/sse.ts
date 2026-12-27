const DETAK_MS = 20_000;
const UMUR_MS = 15 * 60_000;
const MAKS_TERTUNDA = 100;

export type KirimPeristiwa = (peristiwa: string, data: string) => void;

const HEADER = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-store, no-transform",
  "X-Accel-Buffering": "no",
  "X-Content-Type-Options": "nosniff",
};

export function aliranSse(
  signal: AbortSignal,
  mulai: (kirim: KirimPeristiwa) => () => void,
  masihBerlaku: () => Promise<boolean>,
): Response {
  const penyandi = new TextEncoder();
  let akhiri = () => {};

  const isi = new ReadableStream<Uint8Array>({
    start(pengendali) {
      let selesai = false;
      const kirim: KirimPeristiwa = (peristiwa, data) => {
        if (selesai) return;
        if ((pengendali.desiredSize ?? 0) < -MAKS_TERTUNDA) return tutup();
        pengendali.enqueue(penyandi.encode(`event: ${peristiwa}\ndata: ${data}\n\n`));
      };
      const berhenti = mulai(kirim);
      const detak = setInterval(() => void berdetak(), DETAK_MS);
      const umur = setTimeout(tutup, UMUR_MS);
      kirim("detak", "1");

      akhiri = () => {
        if (selesai) return;
        selesai = true;
        clearInterval(detak);
        clearTimeout(umur);
        signal.removeEventListener("abort", tutup);
        berhenti();
      };
      async function berdetak() {
        if (await masihBerlaku().catch(() => true)) kirim("detak", "1");
        else tutup();
      }
      function tutup() {
        if (selesai) return;
        akhiri();
        pengendali.close();
      }

      signal.addEventListener("abort", tutup);
      if (signal.aborted) tutup();
    },
    cancel: () => akhiri(),
  });

  return new Response(isi, { headers: HEADER });
}
