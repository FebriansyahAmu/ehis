"use client";

// Sub-tab Instruksi diet: kartu instruksi yang berlaku + riwayat penggantian/penghentian.
// Satu instruksi berlaku per kunjungan; mengubah diet = instruksi baru (yang lama "Diganti").

import { useEffect, useRef, useState } from "react";
import { CirclePause, Clock, FileText, History, Pencil, Plus, Salad, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";
import { JALUR_ENTERAL_LABEL, ZAT_GIZI, DIET_BY_KEY } from "@/lib/gizi/katalogGizi";
import type { InstruksiDietDTO } from "@/lib/schemas/gizi/giziNutrisi";
import { Baris, Lencana, fmtAngka, fmtWaktu, labelBentuk, labelDiet, type Nada } from "./giziUi";

const STATUS: Record<InstruksiDietDTO["status"], { label: string; nada: Nada }> = {
  aktif: { label: "Berlaku", nada: "aman" },
  diganti: { label: "Diganti", nada: "netral" },
  dihentikan: { label: "Dihentikan", nada: "waspada" },
};

function RincianInstruksi({ i }: { i: InstruksiDietDTO }) {
  const target = ZAT_GIZI.filter((z) => i.target[z.key] !== undefined);
  return (
    <dl className="divide-y divide-slate-100">
      {i.puasa ? (
        <Baris label="Alasan puasa">{i.alasanPuasa}</Baris>
      ) : (
        <>
          <Baris label="Bentuk / rute">{labelBentuk(i)}</Baris>
          <Baris label="Frekuensi">{i.frekuensiUtama}× makan utama · {i.frekuensiSelingan}× selingan</Baris>
          {i.enteral && (
            <Baris label="Formula enteral">
              {i.enteral.formula} · {JALUR_ENTERAL_LABEL[i.enteral.jalur]} · {fmtAngka(i.enteral.volumeMl)} mL × {i.enteral.frekuensi}
              {i.enteral.kecepatanMlJam ? ` · ${i.enteral.kecepatanMlJam} mL/jam` : ""}
              {i.enteral.densitas ? ` · ${i.enteral.densitas} kkal/mL` : ""}
            </Baris>
          )}
          {target.length > 0 && (
            <Baris label="Target / hari">
              <span className="flex flex-wrap gap-1.5">
                {target.map((z) => (
                  <span key={z.key} className="rounded-md bg-slate-100 px-1.5 py-0.5 tabular-nums">
                    {z.label} {fmtAngka(i.target[z.key] ?? 0)} {z.satuan}
                  </span>
                ))}
              </span>
            </Baris>
          )}
        </>
      )}
      {i.pantangan && <Baris label="Pantangan">{i.pantangan}</Baris>}
      {i.instruksi && <Baris label="Instruksi">{i.instruksi}</Baris>}
      {!i.puasa && i.jenisDiet.length > 0 && (
        <Baris label="Kode SATUSEHAT">
          <span className="flex flex-wrap gap-1">
            {i.jenisDiet.map((k) => DIET_BY_KEY[k]).filter(Boolean).map((d) => (
              <span key={d.key} className="rounded bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200 tabular-nums">{d.kode.kode}</span>
            ))}
          </span>
        </Baris>
      )}
    </dl>
  );
}

function DialogHentikan({
  open, onOpenChange, onKonfirmasi,
}: { open: boolean; onOpenChange: (v: boolean) => void; onKonfirmasi: (alasan: string) => Promise<boolean> }) {
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const batalRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) { setAlasan(""); setGalat(false); } }, [open]);

  async function kirim() {
    if (alasan.trim().length < 3) { setGalat(true); document.getElementById("henti-alasan")?.focus(); return; }
    setSibuk(true);
    const ok = await onKonfirmasi(alasan.trim());
    setSibuk(false);
    if (ok) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !sibuk && onOpenChange(v)}>
      <DialogContent data-accent="emerald" className="sm:max-w-md" onOpenAutoFocus={(e) => { e.preventDefault(); batalRef.current?.focus(); }}>
        <DialogHeader>
          <DialogTitle>Hentikan instruksi diet?</DialogTitle>
          <DialogDescription>Pasien tidak lagi memiliki instruksi diet yang berlaku sampai instruksi baru dibuat. Instruksi tetap tersimpan di riwayat.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1">
          <label htmlFor="henti-alasan" className="text-xs font-medium text-slate-700">Alasan<span className="text-red-600" aria-hidden="true"> *</span></label>
          <Textarea id="henti-alasan" rows={2} value={alasan} onChange={(e) => { setAlasan(e.target.value); setGalat(false); }}
            placeholder="Mis. pasien pulang, pindah ke nutrisi parenteral"
            {...(galat ? { "aria-invalid": true, "aria-describedby": "henti-alasan-galat" } : {})} />
          {galat && <p id="henti-alasan-galat" className="text-[11px] text-red-700"><span className="sr-only">Galat: </span>Alasan wajib diisi (minimal 3 karakter)</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button ref={batalRef} type="button" size="xs" variant="outline" disabled={sibuk} onClick={() => onOpenChange(false)}>Batal</Button>
          <Button type="button" size="xs" className="bg-red-600 text-white hover:bg-red-700" disabled={sibuk} onClick={kirim}>
            {sibuk && <Spinner className="size-3" />}Hentikan instruksi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function InstruksiDietPane({
  instruksi, bisaUbah, onBaru, onHentikan,
}: {
  instruksi: InstruksiDietDTO[];
  bisaUbah: boolean;
  onBaru: () => void;
  onHentikan: (id: string, alasan: string) => Promise<boolean>;
}) {
  const aktif = instruksi.find((i) => i.status === "aktif") ?? null;
  const riwayat = instruksi.filter((i) => i !== aktif);
  const [henti, setHenti] = useState(false);

  return (
    <div className="grid gap-4">
      {aktif ? (
        <section aria-labelledby="diet-aktif-judul" className="rounded-xl border border-emerald-200 bg-white shadow-xs">
          <header className="flex flex-wrap items-start justify-between gap-2 border-b border-emerald-100 bg-emerald-50/50 px-4 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span aria-hidden="true" className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 ring-1 ring-emerald-200">
                <Salad className="size-3.5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 id="diet-aktif-judul" className="text-sm font-semibold text-slate-900">{labelDiet(aktif)}</h3>
                  <Lencana nada={aktif.puasa ? "waspada" : "aman"}>{aktif.puasa ? "Puasa" : "Berlaku"}</Lencana>
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500">
                  <Clock className="size-3" aria-hidden="true" />Sejak {fmtWaktu(aktif.waktuMulai)} · {aktif.pemberi} ({aktif.pemberiProfesi})
                </p>
              </div>
            </div>
            {bisaUbah && (
              <div className="flex gap-1.5">
                <Button size="xs" variant="outline" onClick={() => setHenti(true)}><CirclePause />Hentikan</Button>
                <Button size="xs" onClick={onBaru}><Pencil />Ubah diet</Button>
              </div>
            )}
          </header>
          <div className="px-4 py-2"><RincianInstruksi i={aktif} /></div>
          <footer className="flex items-center gap-1.5 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
            <Send className="size-3" aria-hidden="true" />Ikut dikirim ke SATUSEHAT sebagai NutritionOrder bersama data kunjungan.
          </footer>
        </section>
      ) : (
        <Empty className="rounded-xl border border-dashed border-slate-300 bg-white py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon"><FileText /></EmptyMedia>
            <EmptyTitle className="text-sm">Belum ada instruksi diet yang berlaku</EmptyTitle>
            <EmptyDescription className="text-xs">
              Setiap pasien rawat inap perlu order diet awal dari DPJP, lalu disesuaikan dietisien setelah asesmen gizi.
            </EmptyDescription>
          </EmptyHeader>
          {bisaUbah && <EmptyContent><Button size="xs" onClick={onBaru}><Plus />Buat instruksi diet</Button></EmptyContent>}
        </Empty>
      )}

      {riwayat.length > 0 && (
        <section aria-labelledby="diet-riwayat-judul" className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <h3 id="diet-riwayat-judul" className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800">
            <History className="size-3.5 text-slate-500" aria-hidden="true" />Riwayat instruksi <span className="font-normal text-slate-500 tabular-nums">({riwayat.length})</span>
          </h3>
          <ol className="divide-y divide-slate-100">
            {riwayat.map((i) => (
              <li key={i.id}>
                <Collapsible>
                  <CollapsibleTrigger className="group flex w-full items-start gap-3 px-4 py-2.5 text-left outline-none hover:bg-slate-50/70 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/50">
                    <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-full", i.status === "dihentikan" ? "bg-amber-500" : "bg-slate-300")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-xs font-medium text-slate-800">{labelDiet(i)}</span>
                        <Lencana nada={STATUS[i.status].nada}>{STATUS[i.status].label}</Lencana>
                      </span>
                      <span className="mt-0.5 block text-[11px] text-slate-500 tabular-nums">
                        {fmtWaktu(i.waktuMulai)}{i.berakhirAt ? ` – ${fmtWaktu(i.berakhirAt)}` : ""} · {i.pemberi}
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-500 group-data-[state=open]:hidden">Rincian</span>
                    <span className="hidden text-[11px] text-slate-500 group-data-[state=open]:inline">Tutup</span>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-4 pb-3 pl-9">
                    <RincianInstruksi i={i} />
                    {i.status === "dihentikan" && (
                      <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-[11px] text-amber-900">Dihentikan oleh {i.dihentikanOleh}: {i.alasanHenti}</p>
                    )}
                  </CollapsibleContent>
                </Collapsible>
              </li>
            ))}
          </ol>
        </section>
      )}

      {aktif && <DialogHentikan open={henti} onOpenChange={setHenti} onKonfirmasi={(a) => onHentikan(aktif.id, a)} />}
    </div>
  );
}
