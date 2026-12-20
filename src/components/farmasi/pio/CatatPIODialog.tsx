"use client";

// Dialog "Catat pertanyaan" PIO (pertanyaan lisan/telepon yang diterima apoteker). Pilihan = radio chip
// (tanpa dropdown). Penerima = akun login. Galat saat simpan → fokus ke isian pertama yang salah.
// Menutup dengan isian berubah → bilah konfirmasi "Buang isian?". Ctrl/⌘+Enter = simpan.
// Komponen shadcn: Dialog · Button · Input · Textarea · Label · RadioGroup.

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Send } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup } from "@/components/ui/radio-group";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/ui/toastStore";
import {
  KATEGORI_CFG, KATEGORI_LIST, SUMBER_LIST, addPIOEntry,
  type KategoriPIO, type LogPIO, type SumberPertanyaan, type UrgensipIO,
} from "./pioShared";
import { Chip } from "./pioUi";
import { cn } from "@/lib/ui/utils";

export function CatatPIODialog({ open, onOpenChange, onTersimpan }: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  onTersimpan: (id: string) => void;
}) {
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [kotor, setKotor] = useState(false);
  const tutup = (b: boolean) => {
    if (!b && kotor) { setKonfirmasi(true); return; }
    setKonfirmasi(false);
    setKotor(false);
    onOpenChange(b);
  };
  return (
    <Dialog open={open} onOpenChange={tutup}>
      {open && (
        <DialogContent data-accent="emerald" className="max-h-[92vh] gap-0 overflow-y-auto p-0 sm:max-w-xl">
          <Form
            onKotor={setKotor}
            konfirmasi={konfirmasi}
            onBatalKonfirmasi={() => setKonfirmasi(false)}
            onBuang={() => { setKonfirmasi(false); setKotor(false); onOpenChange(false); }}
            onBatal={() => tutup(false)}
            onTersimpan={(id) => { setKotor(false); onOpenChange(false); onTersimpan(id); }}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

function Bidang({ label, wajib, htmlFor, galat, galatId, children }: {
  label: string; wajib?: boolean; htmlFor?: string; galat?: string; galatId?: string; children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {htmlFor ? (
        <Label htmlFor={htmlFor} className="text-xs">{label}{wajib && <span className="text-rose-600"> *</span>}</Label>
      ) : (
        <span className="text-xs font-medium">{label}</span>
      )}
      {children}
      {galat && <p id={galatId} className="text-[11px] text-rose-700">{galat}</p>}
    </div>
  );
}

function Form({ onKotor, konfirmasi, onBatalKonfirmasi, onBuang, onBatal, onTersimpan }: {
  onKotor: (b: boolean) => void;
  konfirmasi: boolean;
  onBatalKonfirmasi: () => void;
  onBuang: () => void;
  onBatal: () => void;
  onTersimpan: (id: string) => void;
}) {
  const { session } = useSession();
  const id = useId();
  const [sumber, setSumber] = useState<SumberPertanyaan>("Dokter");
  const [nama, setNama] = useState("");
  const [unit, setUnit] = useState("");
  const [noRM, setNoRM] = useState("");
  const [kategori, setKategori] = useState<KategoriPIO>("Dosis");
  const [urgensi, setUrgensi] = useState<UrgensipIO>("Reguler");
  const [tanya, setTanya] = useState("");
  const [galat, setGalat] = useState<{ nama?: string; tanya?: string }>({});
  const namaRef = useRef<HTMLInputElement>(null);
  const tanyaRef = useRef<HTMLTextAreaElement>(null);

  const ubah = <T,>(set: (v: T) => void) => (v: T) => { set(v); onKotor(true); };

  function simpan() {
    const g: typeof galat = {};
    if (!nama.trim()) g.nama = "Isi nama penanya.";
    if (!tanya.trim()) g.tanya = "Tulis pertanyaannya.";
    setGalat(g);
    if (g.nama) { namaRef.current?.focus(); return; }
    if (g.tanya) { tanyaRef.current?.focus(); return; }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const entri: LogPIO = {
      id: `pio-${now.getTime()}`,
      noRM: noRM.trim() || undefined,
      tanggal: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      jam: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
      urgensi, sumber,
      namaPenanya: nama.trim(),
      unitAsal: unit.trim() || undefined,
      kategori,
      pertanyaan: tanya.trim(),
      apoteker: session?.namaTampil ?? "—",
      status: "Pending",
    };
    addPIOEntry(entri);
    toast.success("Pertanyaan tercatat", urgensi === "Urgent" ? "Target jawaban ≤ 15 menit" : "Target jawaban ≤ 60 menit");
    onTersimpan(entri.id);
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); simpan(); }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); simpan(); }} onKeyDown={onKey} noValidate>
      <DialogHeader className="border-b border-slate-200 px-4 py-3 pr-12 text-left">
        <DialogTitle className="text-sm">Catat pertanyaan informasi obat</DialogTitle>
        <DialogDescription className="text-xs">
          PMK 72/2016 · diterima oleh {session?.namaTampil ?? "apoteker yang masuk"}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-3 px-4 py-3">
        <Bidang label="Penanya">
          <RadioGroup value={sumber} onValueChange={(v) => ubah(setSumber)(v as SumberPertanyaan)} aria-label="Sumber pertanyaan" className="flex flex-wrap gap-1">
            {SUMBER_LIST.map((s) => <Chip key={s} value={s}>{s}</Chip>)}
          </RadioGroup>
        </Bidang>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Bidang label="Nama penanya" wajib htmlFor={`${id}-nama`} galat={galat.nama} galatId={`${id}-nama-g`}>
            <Input
              ref={namaRef}
              id={`${id}-nama`}
              value={nama}
              onChange={(e) => ubah(setNama)(e.target.value)}
              placeholder={sumber === "Dokter" ? "dr. …" : sumber === "Perawat" ? "Ns. …" : "Nama"}
              aria-invalid={!!galat.nama}
              aria-describedby={galat.nama ? `${id}-nama-g` : undefined}
              className="h-8 text-sm"
            />
          </Bidang>
          <Bidang label="Unit asal" htmlFor={`${id}-unit`}>
            <Input id={`${id}-unit`} value={unit} onChange={(e) => ubah(setUnit)(e.target.value)} placeholder="Bangsal, poli, atau IGD" className="h-8 text-sm" />
          </Bidang>
          <Bidang label="No. RM pasien (bila terkait)" htmlFor={`${id}-rm`}>
            <Input id={`${id}-rm`} value={noRM} onChange={(e) => ubah(setNoRM)(e.target.value)} inputMode="numeric" autoComplete="off" className="h-8 text-sm tabular-nums" />
          </Bidang>
          <Bidang label="Urgensi">
            <RadioGroup value={urgensi} onValueChange={(v) => ubah(setUrgensi)(v as UrgensipIO)} aria-label="Urgensi" className="flex flex-wrap gap-1">
              <Chip value="Reguler">Reguler · ≤ 60 mnt</Chip>
              <Chip value="Urgent">Urgent · ≤ 15 mnt</Chip>
            </RadioGroup>
          </Bidang>
        </div>

        <Bidang label="Kategori">
          <RadioGroup value={kategori} onValueChange={(v) => ubah(setKategori)(v as KategoriPIO)} aria-label="Kategori pertanyaan" className="flex flex-wrap gap-1">
            {KATEGORI_LIST.map((k) => (
              <Chip key={k} value={k}>
                <span aria-hidden="true" className={cn("size-1.5 rounded-full", KATEGORI_CFG[k].dot)} />{k}
              </Chip>
            ))}
          </RadioGroup>
        </Bidang>

        <Bidang label="Pertanyaan" wajib htmlFor={`${id}-tanya`} galat={galat.tanya} galatId={`${id}-tanya-g`}>
          <Textarea
            ref={tanyaRef}
            id={`${id}-tanya`}
            value={tanya}
            onChange={(e) => ubah(setTanya)(e.target.value)}
            rows={4}
            placeholder="Tulis pertanyaan selengkapnya: obat, dosis, kondisi pasien yang relevan"
            aria-invalid={!!galat.tanya}
            aria-describedby={galat.tanya ? `${id}-tanya-g` : undefined}
            className="min-h-24 text-sm [field-sizing:content]"
          />
        </Bidang>
      </div>

      {konfirmasi ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2.5">
          <p className="mr-auto text-xs text-amber-900">Buang isian yang belum disimpan?</p>
          <Button type="button" size="xs" variant="outline" onClick={onBatalKonfirmasi}>Lanjut mengisi</Button>
          <Button type="button" size="xs" variant="destructive" onClick={onBuang}>Buang</Button>
        </div>
      ) : (
        <DialogFooter className="border-t border-slate-200 px-4 py-2.5">
          <Button type="button" size="xs" variant="ghost" onClick={onBatal}>Batal</Button>
          <Button type="submit" size="xs"><Send />Simpan pertanyaan</Button>
        </DialogFooter>
      )}
    </form>
  );
}
