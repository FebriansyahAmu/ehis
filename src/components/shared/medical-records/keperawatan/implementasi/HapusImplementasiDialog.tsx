"use client";

// Konfirmasi hapus satu catatan implementasi (salah catat). Alasan wajib — jejak tetap tersimpan
// di server (hapus lunak). Fokus awal di tombol Batal (aksi aman).

import { useId, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { BATAS } from "@/lib/keperawatan/implementasi/aturanImplementasi";
import type { ImplementasiDTO } from "@/lib/api/keperawatan/implementasi";

interface Props {
  target: ImplementasiDTO | null;
  onClose: () => void;
  onHapus: (target: ImplementasiDTO, alasan: string) => Promise<boolean>;
}

export default function HapusImplementasiDialog({ target, onClose, onHapus }: Props) {
  const uid = useId();
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function konfirmasi(e: React.FormEvent) {
    e.preventDefault();
    if (!target || sibuk) return;
    if (alasan.trim().length < BATAS.alasanHapusMin) {
      setGalat(`Tulis alasan minimal ${BATAS.alasanHapusMin} karakter`);
      document.getElementById(`${uid}-alasan`)?.focus();
      return;
    }
    setSibuk(true);
    const ok = await onHapus(target, alasan.trim());
    setSibuk(false);
    if (ok) { setAlasan(""); setGalat(null); onClose(); }
  }

  return (
    <Dialog open={!!target} onOpenChange={(o) => { if (!o && !sibuk) { setAlasan(""); setGalat(null); onClose(); } }}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={konfirmasi} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Trash2 aria-hidden="true" className="size-4 text-red-600" /> Hapus catatan implementasi?
            </DialogTitle>
            <DialogDescription className="text-xs">
              Gunakan hanya untuk salah catat. Catatan disembunyikan dari rekam medis, tetapi jejaknya beserta alasan tetap tersimpan.
            </DialogDescription>
          </DialogHeader>
          {target && (
            <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">{target.tindakan}</p>
          )}
          <div>
            <label htmlFor={`${uid}-alasan`} className="mb-1 block text-xs font-semibold text-slate-700">
              Alasan penghapusan <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <Textarea id={`${uid}-alasan`} rows={2} value={alasan} required maxLength={BATAS.alasanHapus}
              onChange={(e) => { setAlasan(e.target.value); if (galat) setGalat(null); }}
              placeholder="mis. salah memilih diagnosa / salah pasien"
              aria-invalid={!!galat || undefined} aria-describedby={galat ? `${uid}-g` : undefined}
              className="text-xs" />
            {galat && <p id={`${uid}-g`} className="mt-1 text-[11px] text-red-600">{galat}</p>}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" size="xs" variant="outline" autoFocus onClick={onClose} disabled={sibuk}>Batal</Button>
            <Button type="submit" size="xs" disabled={sibuk} className="bg-red-600 text-white hover:bg-red-700">
              {sibuk ? "Menghapus…" : "Hapus catatan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
