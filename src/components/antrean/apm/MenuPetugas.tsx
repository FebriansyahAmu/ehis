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
import {
  LEBAR_KERTAS, ubahAturanApm, useAturanApm, type LebarKertas, type PilihanKamera,
} from "@/lib/antrean/apm/aturApmStore";
import { cn } from "@/lib/ui/utils";
import { TOMBOL } from "./Layar";
import { useKamera, type KeadaanKamera } from "./pindai/useKamera";
import type { useFullscreen } from "./useFullscreen";

const PILIHAN_KERTAS = LEBAR_KERTAS.map((l) => ({ nilai: l, label: `${l} mm` }));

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
  const aturan = useAturanApm();
  const kamera = useKamera();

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
              <FieldLabel htmlFor="apm-cetak" className="text-base">Cetak struk otomatis</FieldLabel>
              <FieldDescription>
                Struk langsung dicetak saat nomor terbit. Agar tanpa kotak dialog cetak, jalankan Chrome dengan opsi --kiosk-printing.
              </FieldDescription>
            </FieldContent>
            <Switch id="apm-cetak" checked={aturan.cetakOtomatis} onCheckedChange={(v) => ubahAturanApm({ cetakOtomatis: v })} />
          </Field>

          <PilihanMesin<LebarKertas>
            id="apm-kertas"
            judul="Lebar kertas printer"
            nilai={aturan.lebar}
            pilihan={PILIHAN_KERTAS}
            onUbah={(lebar) => ubahAturanApm({ lebar })}
          />

          <PilihanMesin<PilihanKamera>
            id="apm-kamera"
            judul="Kamera untuk memindai QR"
            ket={KET_KAMERA[kamera]}
            nilai={aturan.kamera}
            pilihan={PILIHAN_KAMERA}
            onUbah={(pilihan) => ubahAturanApm({ kamera: pilihan })}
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

interface PropsPilihan<T extends string | number> {
  id: string;
  judul: string;
  ket?: string;
  nilai: T;
  pilihan: readonly { nilai: T; label: string }[];
  onUbah: (nilai: T) => void;
}

function PilihanMesin<T extends string | number>({ id, judul, ket, nilai, pilihan, onUbah }: PropsPilihan<T>) {
  return (
    <FieldSet className="gap-0">
      <FieldLegend variant="label" className="mb-3 text-base">{judul}</FieldLegend>
      <RadioGroup
        value={String(nilai)}
        onValueChange={(v) => {
          const dipilih = pilihan.find((p) => String(p.nilai) === v);
          if (dipilih) onUbah(dipilih.nilai);
        }}
        aria-describedby={ket ? `${id}-ket` : undefined}
        className="auto-cols-fr grid-flow-col"
      >
        {pilihan.map((p) => (
          <FieldLabel
            key={p.nilai}
            htmlFor={`${id}-${p.nilai}`}
            className="h-14 w-full items-center gap-3 rounded-xl border border-border px-4 text-base"
          >
            <RadioGroupItem id={`${id}-${p.nilai}`} value={String(p.nilai)} />
            {p.label}
          </FieldLabel>
        ))}
      </RadioGroup>
      {ket && <FieldDescription id={`${id}-ket`} className="mt-2">{ket}</FieldDescription>}
    </FieldSet>
  );
}
