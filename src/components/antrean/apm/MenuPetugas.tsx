"use client";

import { useRouter } from "next/navigation";
import { LogOut, Maximize, Minimize, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { ubahAturanApm, useAturanApm, type PilihanKamera } from "@/lib/antrean/apm/aturApmStore";
import { cn } from "@/lib/ui/utils";
import { AturanStruk } from "../shared/AturanStruk";
import { PilihanMesin } from "../shared/PilihanMesin";
import { TOMBOL } from "./Layar";
import { useKamera, type KeadaanKamera } from "./pindai/useKamera";
import type { useFullscreen } from "./useFullscreen";

const PILIHAN_KAMERA: readonly { nilai: PilihanKamera; label: string }[] = [
  { nilai: "depan", label: "Depan" },
  { nilai: "belakang", label: "Belakang" },
  { nilai: "mati", label: "Mati" },
];

const KET_KAMERA: Record<KeadaanKamera, string> = {
  memeriksa: "Memeriksa kamera di mesin ini.",
  ada: "Pasien memindai QR di struk pendaftaran. Saat pertama dipakai, pilih Izinkan di Chrome.",
  tidakAda: "Tidak ada kamera di mesin ini, jadi tombol Pindai QR tidak ditampilkan.",
  terkunci: "Kamera hanya bisa dipakai bila anjungan dibuka lewat https atau localhost, jadi tombol Pindai QR tidak ditampilkan.",
};

/** Pengaturan mesin untuk petugas; hanya ada di layar awal agar tidak mengganggu pasien. */
export function MenuPetugas({ layarPenuh }: { layarPenuh: ReturnType<typeof useFullscreen> }) {
  const router = useRouter();
  const { kamera } = useAturanApm();
  const keadaan = useKamera();

  const tutup = () => {
    layarPenuh.exit();
    router.push("/ehis-antrian");
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-12 rounded-xl text-muted-foreground [&_svg:not([class*='size-'])]:size-5">
          <Settings2 aria-hidden /><span className="sr-only">Menu petugas</span>
        </Button>
      </DialogTrigger>
      <DialogContent data-accent="teal" className="gap-6 rounded-2xl p-8 sm:max-w-xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl">Menu petugas</DialogTitle>
          <DialogDescription className="text-base">Pengaturan ini tersimpan di mesin ini saja.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <AturanStruk ukuran="kiosk" />
          <PilihanMesin
            ukuran="kiosk"
            judul="Kamera untuk memindai QR"
            ket={KET_KAMERA[keadaan]}
            nilai={kamera}
            pilihan={PILIHAN_KAMERA}
            onUbah={(baru) => ubahAturanApm({ kamera: baru })}
          />
        </div>

        <Separator />

        <div className="flex flex-wrap gap-3">
          <Button variant="outline" className={cn(TOMBOL, "flex-1 text-base")} onClick={layarPenuh.toggle}>
            {layarPenuh.isFullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
            {layarPenuh.isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
          </Button>
          <Button variant="outline" className={cn(TOMBOL, "flex-1 text-base")} onClick={tutup}>
            <LogOut aria-hidden />Tutup anjungan
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
