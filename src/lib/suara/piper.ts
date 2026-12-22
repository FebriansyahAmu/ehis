import { Errors } from "@/lib/errors/appError";

const BATAS_TUNGGU_MS = 8_000;
const TEMPO = 1.1;
const JEDA_KALIMAT_DETIK = 0.3;
const PENANDA_WAV = "RIFF";

const LAFAL: readonly [RegExp, string][] = [[/\bloket\b/gi, "[[lˈokɛt]]"]];

const sesuaikanLafal = (teks: string): string =>
  LAFAL.reduce((hasil, [pola, fonem]) => hasil.replace(pola, fonem), teks);

async function minta(alamat: string, teks: string): Promise<Buffer> {
  const jawaban = await fetch(new URL("/synthesize", alamat), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: sesuaikanLafal(teks), length_scale: TEMPO, sentence_silence: JEDA_KALIMAT_DETIK }),
    signal: AbortSignal.timeout(BATAS_TUNGGU_MS),
    redirect: "error",
    cache: "no-store",
  });
  if (!jawaban.ok) throw new Error(`status ${jawaban.status}`);
  const isi = Buffer.from(await jawaban.arrayBuffer());
  if (isi.toString("latin1", 0, PENANDA_WAV.length) !== PENANDA_WAV) throw new Error("jawaban bukan WAV");
  return isi;
}

export async function ucapkan(teks: string): Promise<Uint8Array> {
  const alamat = process.env.PIPER_URL;
  if (!alamat) throw Errors.upstream("Server suara belum diatur");
  try {
    return await minta(alamat, teks);
  } catch (e) {
    console.error("[piper] gagal membuat suara:", (e as Error).message);
    throw Errors.upstream("Server suara tidak menjawab");
  }
}
