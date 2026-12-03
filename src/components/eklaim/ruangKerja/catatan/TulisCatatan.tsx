"use client";

// Penulis catatan/komentar klaim. Form asli: tombol submit tetap ada; Ctrl/⌘+Enter hanya pembantu
// (tidak bentrok dengan konfirmasi IME). Isi tidak hilang bila kirim gagal.
// • Jenis = dua radio bergaya segmen (Catatan tetap · Komentar diskusi); topik = radio chip.
// • Textarea selebar wadah, tumbuh mengikuti isi (3–10 baris), penghitung karakter (amber dekat batas,
//   rose lewat batas) ditautkan lewat aria-describedby.
// Komponen shadcn: Textarea · Button · Spinner.

import { useId, useState, type FormEvent } from "react";
import { MessageSquarePlus, Send, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { BATAS_ISI_CATATAN, TOPIK_CATATAN, type JenisCatatan, type TambahCatatanInput, type TopikCatatan } from "@/lib/schemas/eklaim/catatan";
import { cn } from "@/lib/ui/utils";
import { angka } from "../../shared/klaimLabel";
import { TOPIK_LABEL, pintasanKirim } from "./catatanLabel";

const JENIS: { value: JenisCatatan; label: string; ket: string; Ikon: typeof StickyNote }[] = [
  { value: "komentar", label: "Komentar", ket: "Pertanyaan ke tim — bisa dibalas & ditandai selesai", Ikon: MessageSquarePlus },
  { value: "catatan", label: "Catatan", ket: "Keterangan tetap yang menyertai klaim — bisa disematkan", Ikon: StickyNote },
];

const PILIHAN = "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600 has-disabled:opacity-60";

export default function TulisCatatan({ topikAwal = "umum", onKirim }: { topikAwal?: TopikCatatan; onKirim: (input: TambahCatatanInput) => Promise<string | null> }) {
  const id = useId();
  const [jenis, setJenis] = useState<JenisCatatan>("komentar");
  const [topik, setTopik] = useState<TopikCatatan>(topikAwal);
  const [isi, setIsi] = useState("");
  const [kirim, setKirim] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const panjang = isi.trim().length;
  const lewat = isi.length > BATAS_ISI_CATATAN;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (kirim) return;
    if (panjang === 0) {
      setGalat("Tulis isinya dulu.");
      document.getElementById(`${id}-isi`)?.focus();
      return;
    }
    if (lewat) {
      setGalat(`Isi maksimal ${angka(BATAS_ISI_CATATAN)} karakter.`);
      document.getElementById(`${id}-isi`)?.focus();
      return;
    }
    setKirim(true);
    setGalat(null);
    const g = await onKirim({ jenis, topik, isi });
    setKirim(false);
    if (g) setGalat(g);
    else setIsi("");
  };

  return (
    <form onSubmit={(e) => void submit(e)} aria-labelledby={`${id}-judul`} className="flex flex-col gap-3">
      <h3 id={`${id}-judul`} className="sr-only">
        Tulis catatan atau komentar
      </h3>
      <fieldset disabled={kirim} className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <legend className="sr-only">Jenis tulisan</legend>
        <div className="flex rounded-lg bg-slate-100 p-0.5">
          {JENIS.map(({ value, label, Ikon }) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
                "has-checked:bg-white has-checked:text-teal-900 has-checked:shadow-xs has-checked:ring-1 has-checked:ring-teal-200",
                PILIHAN,
              )}
            >
              <input type="radio" name={`${id}-jenis`} value={value} checked={jenis === value} onChange={() => setJenis(value)} className="sr-only" />
              <Ikon aria-hidden="true" className="size-3.5" />
              {label}
            </label>
          ))}
        </div>
        <p className="min-w-0 flex-1 basis-56 self-center text-[11px] text-muted-foreground">{JENIS.find((j) => j.value === jenis)?.ket}</p>
      </fieldset>

      <fieldset disabled={kirim} className="flex flex-wrap items-center gap-1.5">
        <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">Topik</legend>
        {TOPIK_CATATAN.map((t) => (
          <label
            key={t}
            className={cn(
              "cursor-pointer rounded-full bg-white px-2.5 py-0.5 text-[11px] text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-slate-50",
              "has-checked:bg-teal-50 has-checked:text-teal-900 has-checked:ring-2 has-checked:ring-teal-500",
              PILIHAN,
            )}
          >
            <input type="radio" name={`${id}-topik`} value={t} checked={topik === t} onChange={() => setTopik(t)} className="sr-only" />
            {TOPIK_LABEL[t]}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-isi`} className="sr-only">
          Isi {jenis}
        </label>
        <Textarea
          id={`${id}-isi`}
          value={isi}
          readOnly={kirim}
          onChange={(e) => {
            setIsi(e.target.value);
            if (galat) setGalat(null);
          }}
          onKeyDown={(e) => {
            if (pintasanKirim(e)) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          aria-invalid={Boolean(galat) || lewat || undefined}
          aria-describedby={`${id}-hitung${galat ? ` ${id}-galat` : ""}`}
          placeholder={jenis === "komentar" ? "Tanyakan atau minta tindak lanjut, mis. konfirmasi tindakan ke DPJP…" : "Catat alasan pemilihan kode, konfirmasi DPJP, atau kelengkapan berkas…"}
          className="max-h-[10lh] min-h-[3lh] w-full resize-none bg-white text-sm"
        />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            id={`${id}-hitung`}
            className={cn("text-[11px] tabular-nums", lewat ? "text-rose-800" : isi.length > BATAS_ISI_CATATAN * 0.9 ? "text-amber-800" : "text-muted-foreground")}
          >
            {angka(isi.length)}/{angka(BATAS_ISI_CATATAN)} karakter · teks polos
          </span>
          {galat && (
            <span id={`${id}-galat`} role="alert" className="text-[11px] text-rose-800">
              {galat}
            </span>
          )}
          <span className="ml-auto flex items-center gap-2">
            <kbd className="hidden rounded bg-slate-100 px-1 text-[10px] text-muted-foreground ring-1 ring-slate-200 sm:inline">Ctrl/⌘ Enter</kbd>
            <Button type="submit" size="sm" aria-disabled={kirim || undefined} className="h-7 text-xs aria-disabled:cursor-wait">
              {kirim ? <Spinner className="size-3" aria-hidden="true" /> : <Send aria-hidden="true" className="size-3.5" />}
              {kirim ? "Mengirim…" : jenis === "komentar" ? "Kirim komentar" : "Simpan catatan"}
            </Button>
          </span>
        </div>
      </div>
    </form>
  );
}
