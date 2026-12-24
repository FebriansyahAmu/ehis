import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ArahKamera } from "@/lib/antrean/apm/aturApmStore";

export type StatusKamera = "menyiapkan" | "siap" | "ditolak" | "gagal";

const JEDA_BACA = 150;
const HADAP: Record<ArahKamera, "user" | "environment"> = { depan: "user", belakang: "environment" };

const statusGalat = (e: unknown): StatusKamera =>
  e instanceof DOMException && e.name === "NotAllowedError" ? "ditolak" : "gagal";

export function usePindaiQr(arah: ArahKamera, onTeks: (teks: string) => boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<StatusKamera>("menyiapkan");
  const diterima = useEffectEvent(onTeks);

  useEffect(() => {
    const layar = video.current;
    if (!layar) return;
    let lepas = false;
    let jadwal: ReturnType<typeof setTimeout> | undefined;
    let aliran: MediaStream | undefined;

    const hentikan = () => {
      lepas = true;
      clearTimeout(jadwal);
      aliran?.getTracks().forEach((t) => t.stop());
    };

    const mulai = async () => {
      const { buatPembaca } = await import("./pembacaQr");
      if (lepas) return;
      aliran = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: HADAP[arah] }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (lepas) return hentikan();
      aliran.getVideoTracks().forEach((t) => t.addEventListener("ended", () => setStatus("gagal")));
      layar.srcObject = aliran;
      setStatus("siap");

      const baca = buatPembaca();
      const ulangi = () => {
        const teks = baca(layar);
        if (teks && diterima(teks)) return hentikan();
        jadwal = setTimeout(ulangi, JEDA_BACA);
      };
      ulangi();
    };

    mulai().catch((e: unknown) => {
      if (!lepas) setStatus(statusGalat(e));
    });
    return hentikan;
  }, [arah]);

  return { video, status };
}
