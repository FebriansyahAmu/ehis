const BATAS_NYALA_MS = 1_000;
const JEDA_JAGA_MS = 1_000;

export function makePengeras(onTerkunci: (terkunci: boolean) => void) {
  let konteks: AudioContext | null = null;

  const siap = () => konteks?.state === "running";

  function buat(): AudioContext {
    const baru = new AudioContext();
    baru.addEventListener("statechange", () => {
      if (konteks === baru) onTerkunci(!siap());
    });
    return baru;
  }

  async function nyalakan(): Promise<boolean> {
    konteks ??= buat();
    if (siap()) return true;
    await Promise.race([
      konteks.resume().catch(() => undefined),
      new Promise((selesai) => setTimeout(selesai, BATAS_NYALA_MS)),
    ]);
    if (konteks) onTerkunci(!siap());
    return siap();
  }

  async function urai(data: ArrayBuffer): Promise<AudioBuffer> {
    if (!konteks) throw new Error("pengeras suara sudah dimatikan");
    return konteks.decodeAudioData(data);
  }

  function putar(isi: AudioBuffer, signal: AbortSignal): Promise<void> {
    if (!konteks || !siap() || signal.aborted) return Promise.resolve();
    const sumber = konteks.createBufferSource();
    sumber.buffer = isi;
    sumber.connect(konteks.destination);
    return new Promise((selesai) => {
      const usai = () => {
        clearTimeout(jaga);
        signal.removeEventListener("abort", hentikan);
        selesai();
      };
      const hentikan = () => {
        sumber.stop();
        usai();
      };
      const jaga = setTimeout(hentikan, isi.duration * 1000 + JEDA_JAGA_MS);
      sumber.addEventListener("ended", usai);
      signal.addEventListener("abort", hentikan);
      sumber.start();
    });
  }

  function matikan() {
    void konteks?.close();
    konteks = null;
    onTerkunci(false);
  }

  return { nyalakan, urai, putar, matikan };
}
