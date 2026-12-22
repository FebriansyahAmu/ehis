"use client";

import { useRouter } from "next/navigation";
import { LogOut, Maximize, Minimize, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { LEBAR_KERTAS, ubahAturanApm, useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { cn } from "@/lib/ui/utils";
import { TOMBOL } from "./Layar";
import type { useFullscreen } from "./useFullscreen";

/** Pengaturan mesin untuk petugas; hanya ada di layar awal agar tidak mengganggu pasien. */
export function MenuPetugas({ layarPenuh }: { layarPenuh: ReturnType<typeof useFullscreen> }) {
  const router = useRouter();
  const aturan = useAturanApm();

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
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="apm-cetak" className="text-base">Cetak tiket otomatis</FieldLabel>
              <FieldDescription>
                Tiket langsung dicetak saat nomor terbit. Agar tanpa kotak dialog cetak, jalankan Chrome dengan opsi --kiosk-printing.
              </FieldDescription>
            </FieldContent>
            <Switch id="apm-cetak" checked={aturan.cetakOtomatis} onCheckedChange={(v) => ubahAturanApm({ cetakOtomatis: v })} />
          </Field>

          <FieldSet className="gap-0">
            <FieldLegend variant="label" className="mb-3 text-base">Lebar kertas printer</FieldLegend>
            <RadioGroup
              value={String(aturan.lebar)}
              onValueChange={(v) => ubahAturanApm({ lebar: LEBAR_KERTAS.find((l) => String(l) === v) ?? 80 })}
              className="grid-cols-2"
            >
              {LEBAR_KERTAS.map((l) => (
                <FieldLabel key={l} htmlFor={`apm-kertas-${l}`} className="h-14 w-full items-center gap-3 rounded-xl border border-border px-4 text-base">
                  <RadioGroupItem id={`apm-kertas-${l}`} value={String(l)} />{l} mm
                </FieldLabel>
              ))}
            </RadioGroup>
          </FieldSet>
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
