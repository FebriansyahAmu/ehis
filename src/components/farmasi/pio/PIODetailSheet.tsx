"use client";

// Detail satu pertanyaan PIO (Sheet). Pertanyaan menunggu → form apoteker: Jawab (jawaban wajib +
// referensi) atau Rujuk (tujuan rujukan wajib + catatan). Apoteker = akun login (bukan isian bebas).
// Galat saat simpan → fokus ke isian pertama yang salah. Ctrl/⌘+Enter = simpan.
// Komponen shadcn: Sheet · Button · Textarea · Input · Label · RadioGroup.

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { BookMarked, CheckCircle2, Forward, Plus, Send, User, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup } from "@/components/ui/radio-group";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { REFERENSI_SARAN, TARGET_RESPONS_MENIT, fmtDurasi, menitRespons, updatePIOEntry, waktuMasuk, type LogPIO } from "./pioShared";
import { Chip, ChipRespons, KategoriBadge, StatusBadge, UrgentBadge, fmtTanggalJam } from "./pioUi";

export function PIODetailSheet({ log, now, onOpenChange }: { log: LogPIO | null; now: number; onOpenChange: (b: boolean) => void }) {
  return (
    <Sheet open={log !== null} onOpenChange={onOpenChange}>
      <SheetContent data-accent="emerald" className="w-full gap-0 sm:max-w-xl">
        {log && <Isi key={`${log.id}-${log.status}`} l={log} now={now} onSelesai={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function Blok({ judul, children, className }: { judul: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl bg-white p-3 ring-1 ring-slate-200 ring-inset", className)}>
      <h3 className="mb-1 text-[11px] font-medium text-muted-foreground">{judul}</h3>
      {children}
    </section>
  );
}

function Isi({ l, now, onSelesai }: { l: LogPIO; now: number; onSelesai: () => void }) {
  const menunggu = l.status === "Pending";
  return (
    <>
      <SheetHeader className="gap-1 border-b border-slate-200 pr-12">
        <span className="flex flex-wrap items-center gap-1">
          {l.urgensi === "Urgent" && <UrgentBadge />}
          <KategoriBadge k={l.kategori} />
          <StatusBadge s={l.status} />
          <ChipRespons l={l} now={now} />
        </span>
        <SheetTitle className="text-base">Pertanyaan informasi obat</SheetTitle>
        <SheetDescription className="text-xs tabular-nums">
          Masuk {fmtTanggalJam(l)}{l.noRM && <> · {l.noRM}</>} · target respons {fmtDurasi(TARGET_RESPONS_MENIT[l.urgensi])}
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-slate-50/60 p-4">
        <Blok judul="Penanya">
          <p className="flex items-center gap-2 text-xs">
            <User aria-hidden="true" className="size-3.5 text-slate-400" />
            <span className="font-semibold text-slate-800">{l.namaPenanya}</span>
            <span className="text-muted-foreground">{l.sumber}{l.unitAsal && <> · {l.unitAsal}</>}</span>
          </p>
        </Blok>
        <Blok judul="Pertanyaan">
          <p className="text-sm leading-relaxed text-slate-800">{l.pertanyaan}</p>
        </Blok>

        {l.status === "Terjawab" && (
          <section className="rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200 ring-inset">
            <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-emerald-800">
              <CheckCircle2 aria-hidden="true" className="size-3.5" />Jawaban apoteker
              <span className="ml-auto font-normal">{l.apoteker}</span>
            </h3>
            <p className="text-sm leading-relaxed whitespace-pre-line text-emerald-950">{l.jawaban}</p>
          </section>
        )}
        {l.status === "Dirujuk" && (
          <section className="rounded-xl bg-white p-3 ring-1 ring-slate-300 ring-inset">
            <h3 className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
              <Forward aria-hidden="true" className="size-3.5" />Dirujuk ke {l.rujukanKe ?? "—"}
              <span className="ml-auto font-normal text-muted-foreground">{l.apoteker}</span>
            </h3>
            {l.jawaban && <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">{l.jawaban}</p>}
          </section>
        )}
        {!menunggu && (l.referensi?.length ?? 0) > 0 && (
          <Blok judul="Referensi">
            <ul className="flex flex-wrap gap-1">
              {l.referensi!.map((r) => (
                <li key={r} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                  <BookMarked aria-hidden="true" className="size-3 text-slate-400" />{r}
                </li>
              ))}
            </ul>
          </Blok>
        )}

        {menunggu && <FormJawab l={l} now={now} onSelesai={onSelesai} />}
      </div>
    </>
  );
}

type Mode = "jawab" | "rujuk";

function FormJawab({ l, now, onSelesai }: { l: LogPIO; now: number; onSelesai: () => void }) {
  const { session } = useSession();
  const apoteker = session?.namaTampil ?? "";
  const id = useId();
  const [mode, setMode] = useState<Mode>("jawab");
  const [jawaban, setJawaban] = useState("");
  const [rujukanKe, setRujukanKe] = useState("");
  const [refs, setRefs] = useState<string[]>([]);
  const [refBaru, setRefBaru] = useState("");
  const [galat, setGalat] = useState<{ jawaban?: string; rujukanKe?: string }>({});
  const jawabanRef = useRef<HTMLTextAreaElement>(null);
  const rujukRef = useRef<HTMLInputElement>(null);

  const toggleRef = (r: string) => setRefs((a) => (a.includes(r) ? a.filter((x) => x !== r) : [...a, r]));
  const tambahRef = () => {
    const r = refBaru.trim();
    if (r && !refs.includes(r)) setRefs((a) => [...a, r]);
    setRefBaru("");
  };

  function simpan() {
    const g: typeof galat = {};
    if (mode === "jawab" && !jawaban.trim()) g.jawaban = "Tulis jawaban untuk penanya.";
    if (mode === "rujuk" && !rujukanKe.trim()) g.rujukanKe = "Isi tujuan rujukan.";
    setGalat(g);
    if (g.rujukanKe) { rujukRef.current?.focus(); return; }
    if (g.jawaban) { jawabanRef.current?.focus(); return; }

    const waktu = Math.max(0, Math.round((Date.now() - waktuMasuk(l).getTime()) / 60_000));
    updatePIOEntry(l.id, {
      status: mode === "jawab" ? "Terjawab" : "Dirujuk",
      jawaban: jawaban.trim() || undefined,
      rujukanKe: mode === "rujuk" ? rujukanKe.trim() : undefined,
      referensi: refs,
      apoteker: apoteker || "Apoteker",
      waktuResponsMenit: waktu,
    });
    toast.success(mode === "jawab" ? "Jawaban tersimpan" : "Pertanyaan dirujuk", `Waktu respons ${fmtDurasi(waktu)}`);
    onSelesai();
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); simpan(); }
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); simpan(); }}
      onKeyDown={onKey}
      noValidate
      className="flex flex-col gap-3 rounded-xl bg-white p-3 ring-1 ring-emerald-200 ring-inset"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-xs font-semibold text-slate-800">Tanggapan apoteker</h3>
        <RadioGroup value={mode} onValueChange={(v) => { setMode(v as Mode); setGalat({}); }} aria-label="Jenis tanggapan" className="ml-auto flex gap-1">
          <Chip value="jawab"><Send aria-hidden="true" className="size-3" />Jawab</Chip>
          <Chip value="rujuk"><Forward aria-hidden="true" className="size-3" />Rujuk</Chip>
        </RadioGroup>
      </div>

      {mode === "rujuk" && (
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-rujuk`} className="text-xs">Dirujuk ke <span className="text-rose-600">*</span></Label>
          <Input
            ref={rujukRef}
            id={`${id}-rujuk`}
            value={rujukanKe}
            onChange={(e) => setRujukanKe(e.target.value)}
            placeholder="mis. DPJP, Komite Farmasi & Terapi, Pusat Informasi Obat BPOM"
            aria-invalid={!!galat.rujukanKe}
            aria-describedby={galat.rujukanKe ? `${id}-rujuk-g` : undefined}
            className="h-8 text-sm"
          />
          {galat.rujukanKe && <p id={`${id}-rujuk-g`} className="text-[11px] text-rose-700">{galat.rujukanKe}</p>}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-jawab`} className="text-xs">
          {mode === "jawab" ? <>Jawaban <span className="text-rose-600">*</span></> : "Catatan rujukan"}
        </Label>
        <Textarea
          ref={jawabanRef}
          id={`${id}-jawab`}
          value={jawaban}
          onChange={(e) => setJawaban(e.target.value)}
          rows={5}
          placeholder={mode === "jawab" ? "Jawaban berbasis bukti: rekomendasi, dosis/penyesuaian, pemantauan…" : "Alasan dirujuk dan informasi yang sudah disampaikan"}
          aria-invalid={!!galat.jawaban}
          aria-describedby={galat.jawaban ? `${id}-jawab-g` : undefined}
          className="text-sm [field-sizing:content] min-h-24"
        />
        {galat.jawaban && <p id={`${id}-jawab-g`} className="text-[11px] text-rose-700">{galat.jawaban}</p>}
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-xs font-medium">Referensi</legend>
        {refs.length > 0 && (
          <ul aria-label="Referensi dipilih" className="flex flex-wrap gap-1">
            {refs.map((r) => (
              <li key={r} className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 py-0.5 pr-0.5 pl-1.5 text-[11px] text-emerald-900 ring-1 ring-emerald-200 ring-inset">
                {r}
                <button type="button" onClick={() => toggleRef(r)} aria-label={`Hapus referensi ${r}`} className="rounded-sm p-0.5 hover:bg-emerald-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  <X className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-1">
          {REFERENSI_SARAN.filter((r) => !refs.includes(r)).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => toggleRef(r)}
              className="inline-flex h-6 items-center gap-0.5 rounded-md bg-white px-1.5 text-[11px] text-slate-600 ring-1 ring-slate-200 ring-inset hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Plus aria-hidden="true" className="size-3" />{r}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <Input
            value={refBaru}
            onChange={(e) => setRefBaru(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); tambahRef(); } }}
            placeholder="Referensi lain (Enter untuk menambah)"
            aria-label="Tambah referensi lain"
            className="h-7 text-xs"
          />
          <Button type="button" size="xs" variant="outline" onClick={tambahRef} disabled={!refBaru.trim()}>Tambah</Button>
        </div>
      </fieldset>

      <SheetFooter className="flex-row items-center gap-2 p-0">
        <p className="mr-auto text-[11px] text-muted-foreground">
          {apoteker ? <>Dicatat atas nama <span className="font-medium text-slate-700">{apoteker}</span></> : "Sesi belum dimuat"}
          {" · "}menunggu {fmtDurasi(menitRespons(l, now))}
        </p>
        <Button type="submit" size="xs">
          {mode === "jawab" ? <><Send />Simpan jawaban</> : <><Forward />Simpan rujukan</>}
        </Button>
      </SheetFooter>
    </form>
  );
}
