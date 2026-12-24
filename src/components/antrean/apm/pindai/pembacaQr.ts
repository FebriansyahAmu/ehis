import jsQR from "jsqr";

const SISI = 640;

export function buatPembaca(): (video: HTMLVideoElement) => string | null {
  const kanvas = document.createElement("canvas");
  kanvas.width = SISI;
  kanvas.height = SISI;
  const kuas = kanvas.getContext("2d", { willReadFrequently: true });

  return (video) => {
    const { videoWidth: lebar, videoHeight: tinggi } = video;
    const sisi = Math.min(lebar, tinggi);
    if (!kuas || sisi === 0) return null;
    kuas.drawImage(video, (lebar - sisi) / 2, (tinggi - sisi) / 2, sisi, sisi, 0, 0, SISI, SISI);
    const { data } = kuas.getImageData(0, 0, SISI, SISI);
    return jsQR(data, SISI, SISI, { inversionAttempts: "dontInvert" })?.data ?? null;
  };
}
