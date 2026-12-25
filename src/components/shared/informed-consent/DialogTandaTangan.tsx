"use client";

// Dialog tanda tangan (shadcn Dialog + Tabs): gambar di layar atau foto TTD di kertas.
// Untuk pemberi persetujuan, pernyataan dibacakan dulu dan harus dikonfirmasi sebelum area TTD aktif.

import { useState } from "react";
import { Camera, PenLine } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import SignatureDrawPane from "./SignatureDrawPane";
import WebcamCapturePane from "./WebcamCapturePane";
import type { GambarTtd, PeranTtd } from "./icForm";

const JUDUL: Record<PeranTtd, string> = {
  penanda: "Tanda tangan pemberi persetujuan",
  dokter: "Tanda tangan dokter",
  saksi: "Tanda tangan saksi tenaga kesehatan",
};

export function DialogTandaTangan({ peran, onOpenChange, nama, pernyataan, onSimpan }: {
  /** null = tertutup. */
  peran: PeranTtd | null;
  onOpenChange: (o: boolean) => void;
  nama: string;
  /** Teks yang harus dipahami sebelum TTD (khusus pemberi persetujuan). */
  pernyataan?: string;
  onSimpan: (peran: PeranTtd, ttd: GambarTtd) => void;
}) {
  return (
    <Dialog open={!!peran} onOpenChange={onOpenChange}>
      <DialogContent data-accent="sky" className="max-h-[92dvh] max-w-xl gap-3 overflow-y-auto p-5">
        {peran && (
          <IsiDialog key={peran} peran={peran} nama={nama} pernyataan={pernyataan} onSimpan={onSimpan} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function IsiDialog({ peran, nama, pernyataan, onSimpan }: {
  peran: PeranTtd; nama: string; pernyataan?: string; onSimpan: (peran: PeranTtd, ttd: GambarTtd) => void;
}) {
  const butuhKonfirmasi = peran === "penanda" && !!pernyataan;
  const [paham, setPaham] = useState(!butuhKonfirmasi);
  const [metode, setMetode] = useState<GambarTtd["metode"]>("draw");

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-sm">{JUDUL[peran]}</DialogTitle>
        <DialogDescription className="text-xs">
          {nama ? <>Ditandatangani oleh <span className="font-medium text-slate-800">{nama}</span>.</> : "Nama penanda tangan belum diisi."}
        </DialogDescription>
      </DialogHeader>

      {butuhKonfirmasi && (
        <div className="flex flex-col gap-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
          <p className="text-[12px] leading-relaxed text-slate-700 text-pretty">{pernyataan}</p>
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2">
            <Label htmlFor="ic-paham" className="text-[12px] font-medium text-slate-800">
              Pernyataan di atas sudah dibacakan dan dipahami
            </Label>
            <Switch id="ic-paham" checked={paham} onCheckedChange={setPaham} />
          </div>
        </div>
      )}

      <div aria-disabled={!paham} className={paham ? undefined : "pointer-events-none opacity-40"} inert={!paham || undefined}>
        <Tabs value={metode} onValueChange={(v) => setMetode(v as GambarTtd["metode"])}>
          <TabsList className="h-7">
            <TabsTrigger value="draw" className="h-6 gap-1 px-2 text-xs"><PenLine aria-hidden className="size-3" /> Gambar di layar</TabsTrigger>
            <TabsTrigger value="webcam" className="h-6 gap-1 px-2 text-xs"><Camera aria-hidden className="size-3" /> Foto TTD di kertas</TabsTrigger>
          </TabsList>
          <TabsContent value="draw" className="mt-2">
            <SignatureDrawPane onCapture={(data) => onSimpan(peran, { metode: "draw", data })} />
          </TabsContent>
          <TabsContent value="webcam" className="mt-2">
            {metode === "webcam" && <WebcamCapturePane onCapture={(data) => onSimpan(peran, { metode: "webcam", data })} />}
          </TabsContent>
        </Tabs>
      </div>
      {!paham && <p className="text-[11px] text-slate-500">Aktifkan konfirmasi di atas untuk membuka area tanda tangan.</p>}
    </>
  );
}
