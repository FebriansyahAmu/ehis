import { useState } from "react";
import { ScanQrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { cn } from "@/lib/ui/utils";
import { TOMBOL } from "../Layar";
import { PindaiQr } from "./PindaiQr";
import { useKamera } from "./useKamera";

interface Props {
  idIsian: string;
  onKode: (kode: string) => void;
  className?: string;
}

export function TombolPindai({ idIsian, onKode, className }: Props) {
  const { kamera } = useAturanApm();
  const keadaan = useKamera();
  const [buka, setBuka] = useState(false);

  if (kamera === "mati" || keadaan !== "ada") return null;

  const tutup = () => setBuka(false);
  const pakai = (kode: string) => {
    tutup();
    onKode(kode);
  };

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <DialogTrigger asChild>
        <Button type="button" className={cn(TOMBOL, className)}>
          <ScanQrCode aria-hidden />
          Pindai QR
        </Button>
      </DialogTrigger>
      <DialogContent
        data-accent="teal"
        showCloseButton={false}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          document.getElementById(idIsian)?.focus();
        }}
        className="gap-5 rounded-2xl p-8 sm:max-w-xl"
      >
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl">Pindai QR kode booking</DialogTitle>
          <DialogDescription className="text-lg">
            Kamera hanya dipakai untuk membaca QR. Gambarnya tidak disimpan.
          </DialogDescription>
        </DialogHeader>
        <PindaiQr arah={kamera} onKode={pakai} onHabis={tutup} />
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" className={TOMBOL}>Batal, ketik kode saja</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
