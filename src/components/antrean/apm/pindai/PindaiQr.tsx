import { useEffect, useEffectEvent, useState } from "react";
import { CameraOff } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import type { ArahKamera } from "@/lib/antrean/apm/aturApmStore";
import { kodeDariQr } from "@/lib/antrean/apm/isian";
import { cn } from "@/lib/ui/utils";
import { usePindaiQr, type StatusKamera } from "./usePindaiQr";

const BATAS_PINDAI = 45_000;

const PESAN: Record<StatusKamera, string> = {
  menyiapkan: "Menyiapkan kamera",
  siap: "Arahkan QR ke dalam kotak, sekitar satu jengkal dari kamera.",
  ditolak: "Kamera belum diizinkan. Ketik kode booking, atau minta bantuan petugas.",
  gagal: "Kamera tidak bisa dipakai. Ketik kode booking, atau minta bantuan petugas.",
};

interface Props {
  arah: ArahKamera;
  onKode: (kode: string) => void;
  onHabis: () => void;
}

export function PindaiQr({ arah, onKode, onHabis }: Props) {
  const [bukanKode, setBukanKode] = useState(false);
  const { video, status } = usePindaiQr(arah, (teks) => {
    const kode = kodeDariQr(teks);
    setBukanKode(kode === null);
    if (kode !== null) onKode(kode);
    return kode !== null;
  });
  const habis = useEffectEvent(onHabis);

  useEffect(() => {
    const id = setTimeout(() => habis(), BATAS_PINDAI);
    return () => clearTimeout(id);
  }, []);

  const siap = status === "siap";

  return (
    <div className="flex flex-col gap-4">
      <div className="relative mx-auto aspect-square w-[min(100%,50dvh)] overflow-hidden rounded-2xl bg-slate-900">
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label="Tampilan kamera"
          className={cn("size-full object-cover", arah === "depan" && "-scale-x-100", !siap && "invisible")}
        />
        {siap ? (
          <span className="absolute inset-[14%] rounded-3xl border-4 border-white/90" aria-hidden />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-slate-300">
            {status === "menyiapkan" ? (
              <Spinner role="presentation" aria-label={undefined} className="size-10" />
            ) : (
              <CameraOff className="size-12" aria-hidden />
            )}
          </span>
        )}
      </div>
      <p role="status" className={cn("text-center text-lg leading-snug text-pretty", bukanKode && siap && "font-medium text-rose-700")}>
        {bukanKode && siap ? "QR ini bukan kode booking. Pakai QR di struk pendaftaran." : PESAN[status]}
      </p>
    </div>
  );
}
