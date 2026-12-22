"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TOMBOL } from "./Layar";

/** Tanya dulu sebelum layar kembali ke awal; menyentuh di luar kotak juga berarti masih di sini. */
export function DialogDiam({ sisa, onLanjut, onSelesai }: { sisa: number | null; onLanjut: () => void; onSelesai: () => void }) {
  return (
    <Dialog open={sisa !== null} onOpenChange={(buka) => { if (!buka) onLanjut(); }}>
      <DialogContent data-accent="teal" showCloseButton={false} className="gap-6 rounded-2xl p-8 sm:max-w-xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-2xl">Masih di sini?</DialogTitle>
          <DialogDescription className="text-lg">
            Untuk menjaga data Anda, layar akan kembali ke awal sebentar lagi.
          </DialogDescription>
        </DialogHeader>
        <p role="timer" className="text-5xl font-semibold tabular-nums">{sisa ?? 0}<span className="ml-2 text-lg font-normal text-muted-foreground">detik</span></p>
        <DialogFooter className="gap-3">
          <Button variant="outline" className={TOMBOL} onClick={onSelesai}>Selesai</Button>
          <Button className={TOMBOL} onClick={onLanjut}>Ya, lanjutkan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
