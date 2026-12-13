"use client";

// Dialog "Catat sesi edukasi" (shadcn Dialog). Satu sesi bisa mencakup beberapa topik → satu log
// per topik (server). Pemahaman dievaluasi dengan teach-back (KE 5: pasien/keluarga menjelaskan
// ulang). Petugas = akun login (server-otoritatif), tidak diisi di sini.

import { useEffect, useId, useState } from "react";
import { CircleAlert, MessageSquareQuote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { cn } from "@/lib/ui/utils";
import { kunciHariLokal, type Pemahaman } from "@/lib/discharge/katalogDischarge";
import { METODE_EDUKASI, PENERIMA_EDUKASI, PROFESI_EDUKASI, type TopikEdukasi } from "./dischargeShared";
import { ChipPilih, KELAS_INPUT, LabelIsian, PilihSatu, type OpsiSatu } from "./dpUi";

export interface DraftSesi {
  tanggal: string;
  profesi: string;
  metode: string;
  penerima: string;
  pemahaman: Pemahaman | "";
  catatan: string;
}

const opsi = (arr: readonly string[]): OpsiSatu[] => arr.map((v) => ({ value: v, label: v }));
const OPSI_PAHAM: OpsiSatu[] = [
  { value: "Paham", label: "Paham — mampu menjelaskan ulang", nada: "aman" },
  { value: "Perlu Ulang", label: "Sebagian — perlu diulang", nada: "waspada" },
  { value: "Tidak Paham", label: "Belum paham", nada: "bahaya" },
];

export function SesiEdukasiDialog({
  open, onOpenChange, topik, topikAwal, profesiAwal, petugas, hambatan, onSimpan,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  topik: TopikEdukasi[];
  topikAwal: string[];
  profesiAwal: string;
  petugas: string;
  /** Ringkasan KE 3 (hambatan/penerjemah) — pengingat saat memberi edukasi. */
  hambatan: string[];
  onSimpan: (draft: DraftSesi & { pemahaman: Pemahaman }, topikIds: string[]) => Promise<boolean>;
}) {
  const uid = useId();
  const [pilih, setPilih] = useState<string[]>([]);
  const [d, setD] = useState<DraftSesi>({ tanggal: "", profesi: "", metode: "", penerima: "", pemahaman: "", catatan: "" });
  const [cobaSimpan, setCobaSimpan] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPilih(topikAwal);
    setD({ tanggal: kunciHariLokal(), profesi: profesiAwal, metode: "Lisan", penerima: "Keduanya", pemahaman: "", catatan: "" });
    setCobaSimpan(false);
  }, [open, topikAwal, profesiAwal]);

  const galat = {
    topik: pilih.length === 0 ? "Pilih minimal satu topik" : "",
    tanggal: !d.tanggal ? "Isi tanggal" : d.tanggal > kunciHariLokal() ? "Tanggal tidak boleh di masa depan" : "",
    profesi: !d.profesi ? "Pilih profesi" : "",
    pemahaman: !d.pemahaman ? "Nilai pemahaman (teach-back)" : "",
  };
  const daftarGalat = Object.values(galat).filter(Boolean);

  async function simpan() {
    setCobaSimpan(true);
    if (daftarGalat.length || !d.pemahaman || sibuk) return;
    setSibuk(true);
    const ok = await onSimpan({ ...d, pemahaman: d.pemahaman }, pilih);
    setSibuk(false);
    if (ok) onOpenChange(false);
  }

  const tampil = (k: keyof typeof galat) => cobaSimpan && galat[k];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!sibuk) onOpenChange(v); }}>
      <DialogContent
        data-accent="teal"
        className="flex max-h-[min(92dvh,48rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); void simpan(); } }}
      >
        <DialogHeader className="border-b border-slate-100 px-5 py-3.5 text-left">
          <DialogTitle className="text-base">Catat sesi edukasi</DialogTitle>
          <DialogDescription className="text-xs">Pemberi edukasi: {petugas || "akun login"} · satu catatan dibuat untuk tiap topik yang dipilih</DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto overscroll-contain px-5 py-4">
          {hambatan.length > 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
              Hambatan belajar (KE 3): {hambatan.join(", ")}. Sesuaikan cara & media edukasi.
            </p>
          )}

          <div role="group" aria-labelledby={`${uid}-tp`} aria-describedby={tampil("topik") ? `${uid}-tp-g` : undefined} className="grid gap-1.5">
            <LabelIsian id={`${uid}-tp`} wajib>Topik yang dibahas</LabelIsian>
            <div className="flex flex-wrap gap-1.5">
              {topik.map((t) => (
                <ChipPilih key={t.id} aktif={pilih.includes(t.id)} onClick={() => setPilih((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : [...p, t.id]))}>
                  {t.topik}
                </ChipPilih>
              ))}
            </div>
            {tampil("topik") && <p id={`${uid}-tp-g`} className="text-[11px] text-red-700">{galat.topik}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid content-start gap-1.5">
              <LabelIsian htmlFor={`${uid}-tg`} wajib>Tanggal</LabelIsian>
              <DatePicker id={`${uid}-tg`} value={d.tanggal} onChange={(v) => setD({ ...d, tanggal: v })} clearable={false} invalid={!!tampil("tanggal")} ariaDescribedBy={tampil("tanggal") ? `${uid}-tg-g` : undefined} />
              {tampil("tanggal") && <p id={`${uid}-tg-g`} className="text-[11px] text-red-700">{galat.tanggal}</p>}
            </div>
            <div className="grid content-start gap-1.5">
              <LabelIsian id={`${uid}-pr`} wajib>Profesi pemberi edukasi</LabelIsian>
              <PilihSatu labelId={`${uid}-pr`} value={d.profesi} onChange={(v) => setD({ ...d, profesi: v })} opsi={opsi(PROFESI_EDUKASI)} />
            </div>
            <div className="grid content-start gap-1.5">
              <LabelIsian id={`${uid}-mt`}>Metode / media</LabelIsian>
              <PilihSatu labelId={`${uid}-mt`} value={d.metode} onChange={(v) => setD({ ...d, metode: v })} opsi={opsi(METODE_EDUKASI)} />
            </div>
            <div className="grid content-start gap-1.5">
              <LabelIsian id={`${uid}-pn`}>Penerima</LabelIsian>
              <PilihSatu labelId={`${uid}-pn`} value={d.penerima} onChange={(v) => setD({ ...d, penerima: v })} opsi={opsi(PENERIMA_EDUKASI)} />
            </div>
          </div>

          <div className="grid gap-1.5 rounded-lg bg-teal-50/60 p-3 ring-1 ring-teal-100">
            <p className="flex items-center gap-1.5 text-xs font-medium text-teal-900">
              <MessageSquareQuote className="size-3.5" aria-hidden="true" /> Evaluasi teach-back
            </p>
            <p className="text-[11px] text-teal-900/80">Minta pasien/keluarga menjelaskan ulang dengan kata-kata sendiri (“Coba ceritakan, obat ini diminum kapan?”). Ulangi bagian yang belum tepat.</p>
            <LabelIsian id={`${uid}-ph`} wajib>Hasil pemahaman</LabelIsian>
            <PilihSatu labelId={`${uid}-ph`} value={d.pemahaman} onChange={(v) => setD({ ...d, pemahaman: v as Pemahaman })} opsi={OPSI_PAHAM} />
            {tampil("pemahaman") && <p className="text-[11px] text-red-700">{galat.pemahaman}</p>}
          </div>

          <div className="grid gap-1.5">
            <LabelIsian htmlFor={`${uid}-ct`}>Catatan</LabelIsian>
            <textarea id={`${uid}-ct`} rows={2} value={d.catatan} onChange={(e) => setD({ ...d, catatan: e.target.value })} placeholder="Bagian yang perlu diulang, respons pasien, materi tertulis yang diberikan…" className={cn(KELAS_INPUT, "field-sizing-content min-h-14 resize-y")} />
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-xs" aria-live="polite">
            {cobaSimpan && daftarGalat.length > 0
              ? <span className="flex items-center gap-1.5 text-red-700"><CircleAlert className="size-3.5" aria-hidden="true" />{daftarGalat.join(" · ")}</span>
              : <span className="text-slate-500">{pilih.length} topik dipilih · Ctrl/⌘ + Enter untuk menyimpan</span>}
          </div>
          <div className="flex shrink-0 justify-end gap-2">
            <Button type="button" size="xs" variant="outline" disabled={sibuk} onClick={() => onOpenChange(false)}>Batal</Button>
            <Button type="button" size="xs" disabled={sibuk} onClick={() => void simpan()}>
              {sibuk && <Spinner className="size-3" />}Simpan sesi
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
