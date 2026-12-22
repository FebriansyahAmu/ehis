const BATAS_MUAT_MS = 1_000;
const BATAS_BICARA_MS = 15_000;
const KECEPATAN = 0.95;

async function suaraIndonesia(): Promise<SpeechSynthesisVoice | undefined> {
  if (!("speechSynthesis" in window)) return undefined;
  const { speechSynthesis } = window;
  if (speechSynthesis.getVoices().length === 0) {
    await new Promise((selesai) => {
      speechSynthesis.addEventListener("voiceschanged", selesai, { once: true });
      setTimeout(selesai, BATAS_MUAT_MS);
    });
  }
  return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("id"));
}

export async function bacakanPeramban(teks: string, signal: AbortSignal): Promise<boolean> {
  const suara = await suaraIndonesia();
  if (!suara || signal.aborted) return false;
  return new Promise((selesai) => {
    const ucapan = new SpeechSynthesisUtterance(teks);
    const usai = (berhasil: boolean) => {
      clearTimeout(jaga);
      signal.removeEventListener("abort", hentikan);
      selesai(berhasil);
    };
    const hentikan = () => {
      window.speechSynthesis.cancel();
      usai(false);
    };
    const jaga = setTimeout(hentikan, BATAS_BICARA_MS);
    ucapan.voice = suara;
    ucapan.lang = suara.lang;
    ucapan.rate = KECEPATAN;
    ucapan.addEventListener("end", () => usai(true));
    ucapan.addEventListener("error", () => usai(false));
    signal.addEventListener("abort", hentikan);
    window.speechSynthesis.speak(ucapan);
  });
}
