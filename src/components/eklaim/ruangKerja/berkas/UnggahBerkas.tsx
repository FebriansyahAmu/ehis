"use client";

// Formulir unggah berkas klaim (C-A26): seret-lepas / pilih berkas → jenis (pilihan terlihat) → keterangan opsional.
// • Input berkas asli disembunyikan secara visual (sr-only), BUKAN display:none — tetap terjangkau papan ketik
//   & pembaca layar; area seret = <label> miliknya.
// • Validasi saat kirim (bukan saat mengetik): galat tampil di bawah isian (aria-invalid + aria-describedby) dan fokus
//   pindah ke isian salah pertama. Tombol kirim tidak dimatikan sebelum dikirim; sesudah dikirim → aria-disabled.
// • Galat server ditampilkan berbahasa pengguna (pesanBerkas); isian tidak dikosongkan bila gagal.
// Komponen shadcn: Button · RadioGroup · Textarea · Label · Spinner.

import { useId, useRef, useState, type DragEvent, type FormEvent } from "react";
import { CloudUpload, FileImage, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { BATAS_KETERANGAN_BERKAS, JENIS_UNGGAH, type JenisUnggah } from "@/lib/schemas/eklaim/berkas";
import { cn } from "@/lib/ui/utils";
import { JENIS_INFO, cekBerkasKlien, ukuran } from "./berkasLabel";

export interface IsianUnggah {
  berkas: File;
  jenis: JenisUnggah;
  keterangan: string;
}

type Galat = Partial<Record<"berkas" | "jenis" | "keterangan" | "kirim", string>>;

export default function UnggahBerkas({ onUnggah }: { onUnggah: (isi: IsianUnggah) => Promise<string | null> }) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [berkas, setBerkas] = useState<File | null>(null);
  const [jenis, setJenis] = useState<JenisUnggah | "">("");
  const [keterangan, setKeterangan] = useState("");
  const [seret, setSeret] = useState(false);
  const [galat, setGalat] = useState<Galat>({});
  const [proses, setProses] = useState(false);

  const pilih = (f: File | undefined | null) => {
    if (!f) return;
    setBerkas(f);
    const g = cekBerkasKlien(f);
    setGalat((p) => ({ ...p, berkas: g ?? undefined, kirim: undefined }));
  };

  const lepas = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setSeret(false);
    pilih(e.dataTransfer.files?.[0]);
  };

  const kosongkan = () => {
    setBerkas(null);
    setJenis("");
    setKeterangan("");
    setGalat({});
    if (inputRef.current) inputRef.current.value = "";
  };

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (proses) return;
    const g: Galat = {
      berkas: !berkas ? "Pilih berkas yang akan diunggah." : (cekBerkasKlien(berkas) ?? undefined),
      jenis: !jenis ? "Pilih jenis berkas." : undefined,
      keterangan: keterangan.trim().length > BATAS_KETERANGAN_BERKAS ? `Keterangan maksimal ${BATAS_KETERANGAN_BERKAS} karakter.` : undefined,
    };
    setGalat(g);
    const salah = (["berkas", "jenis", "keterangan"] as const).find((k) => g[k]);
    if (salah) {
      // Grup radio: fokus ke pilihan pertama (akar grup tidak bisa difokus).
      document.getElementById(salah === "jenis" ? `${id}-j-${JENIS_UNGGAH[0]}` : `${id}-${salah}`)?.focus();
      return;
    }
    setProses(true);
    const gagal = await onUnggah({ berkas: berkas!, jenis: jenis as JenisUnggah, keterangan });
    setProses(false);
    if (gagal) setGalat({ kirim: gagal });
    else kosongkan();
  };

  const IkonBerkas = berkas?.type.startsWith("image/") ? FileImage : FileText;
  const sisa = BATAS_KETERANGAN_BERKAS - keterangan.length;

  return (
    <form onSubmit={kirim} aria-label="Unggah berkas" noValidate className="flex flex-col gap-3">

      {/* Berkas */}
      <div className="flex flex-col gap-1.5">
        <input
          ref={inputRef}
          id={`${id}-berkas`}
          name="berkas"
          type="file"
          accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
          className="peer sr-only"
          aria-invalid={galat.berkas ? true : undefined}
          aria-describedby={`${id}-berkas-ket${galat.berkas ? ` ${id}-berkas-galat` : ""}`}
          onChange={(e) => pilih(e.target.files?.[0])}
        />
        <label
          htmlFor={`${id}-berkas`}
          onDragOver={(e) => {
            e.preventDefault();
            setSeret(true);
          }}
          onDragLeave={() => setSeret(false)}
          onDrop={lepas}
          className={cn(
            "group flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-colors",
            "peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600 peer-focus-visible:ring-offset-2",
            seret ? "border-teal-500 bg-teal-50" : galat.berkas ? "border-rose-300 bg-rose-50/50" : "border-slate-300 bg-slate-50/60 hover:border-teal-400 hover:bg-teal-50/40",
          )}
        >
          {berkas ? (
            <span className="flex w-full min-w-0 items-center gap-2.5 text-left">
              <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-teal-700 shadow-xs">
                <IkonBerkas className="size-4" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-xs font-medium">{berkas.name}</span>
                <span className="text-[11px] text-muted-foreground tabular-nums">{ukuran(berkas.size)} · klik untuk mengganti</span>
              </span>
            </span>
          ) : (
            <>
              <CloudUpload aria-hidden="true" className={cn("size-6 transition-colors", seret ? "text-teal-600" : "text-slate-400 group-hover:text-teal-600")} />
              <span className="text-xs font-medium">
                {seret ? "Lepaskan untuk memilih berkas" : <>Seret berkas ke sini atau <span className="text-teal-700 underline underline-offset-2">pilih dari perangkat</span></>}
              </span>
            </>
          )}
          <span id={`${id}-berkas-ket`} className="text-[10px] text-muted-foreground">
            PDF, JPG, atau PNG · maksimal 10 MB
          </span>
        </label>
        {berkas && (
          <Button type="button" size="xs" variant="ghost" onClick={kosongkan} className="self-start text-muted-foreground">
            <X aria-hidden="true" />
            Batal pilih
          </Button>
        )}
        {galat.berkas && (
          <p id={`${id}-berkas-galat`} className="text-[11px] text-rose-700">
            {galat.berkas}
          </p>
        )}
      </div>

      {/* Jenis */}
      <fieldset className="flex flex-col gap-1.5" aria-describedby={galat.jenis ? `${id}-jenis-galat` : undefined}>
        <legend className="mb-1.5 text-xs font-medium">
          Jenis berkas <span className="text-rose-600" aria-hidden="true">*</span>
        </legend>
        <RadioGroup
          id={`${id}-jenis`}
          value={jenis}
          onValueChange={(v) => {
            setJenis(v as JenisUnggah);
            setGalat((p) => ({ ...p, jenis: undefined }));
          }}
          aria-required="true"
          aria-invalid={galat.jenis ? true : undefined}
          className="flex flex-wrap gap-1.5"
        >
          {JENIS_UNGGAH.map((j) => {
            const info = JENIS_INFO[j];
            const rid = `${id}-j-${j}`;
            return (
              <div key={j} className="relative">
                <RadioGroupItem value={j} id={rid} className="peer sr-only" />
                <Label
                  htmlFor={rid}
                  title={info.ket}
                  className={cn(
                    "flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium text-slate-700 transition-colors",
                    "border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/50",
                    "peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600 peer-focus-visible:ring-offset-1",
                    "peer-data-[state=checked]:border-teal-600 peer-data-[state=checked]:bg-teal-50 peer-data-[state=checked]:text-teal-900",
                  )}
                >
                  <info.Ikon aria-hidden="true" className="size-3" />
                  {info.label}
                </Label>
              </div>
            );
          })}
        </RadioGroup>
        {galat.jenis && (
          <p id={`${id}-jenis-galat`} className="text-[11px] text-rose-700">
            {galat.jenis}
          </p>
        )}
      </fieldset>

      {/* Keterangan */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-keterangan`} className="text-xs font-medium">
          Keterangan <span className="font-normal text-muted-foreground">(opsional)</span>
        </Label>
        <Textarea
          id={`${id}-keterangan`}
          name="keterangan"
          value={keterangan}
          onChange={(e) => {
            setKeterangan(e.target.value);
            if (galat.keterangan) setGalat((p) => ({ ...p, keterangan: undefined }));
          }}
          rows={2}
          maxLength={BATAS_KETERANGAN_BERKAS + 50}
          placeholder="Mis. laporan operasi dari RS jejaring, hasil EKG cetak, KTP wali pasien"
          aria-invalid={galat.keterangan ? true : undefined}
          aria-describedby={`${id}-keterangan-ket${galat.keterangan ? ` ${id}-keterangan-galat` : ""}`}
          className="min-h-14 text-xs"
        />
        <p id={`${id}-keterangan-ket`} className={cn("text-[10px] tabular-nums", sisa < 0 ? "text-rose-700" : "text-muted-foreground")}>
          Membantu verifikator memahami isi berkas · sisa {sisa} karakter
        </p>
        {galat.keterangan && (
          <p id={`${id}-keterangan-galat`} className="text-[11px] text-rose-700">
            {galat.keterangan}
          </p>
        )}
      </div>

      {galat.kirim && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-900">
          {galat.kirim}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" size="xs" aria-disabled={proses || undefined} className="aria-disabled:opacity-70">
          {proses ? <Spinner className="size-3" aria-hidden="true" /> : <CloudUpload aria-hidden="true" />}
          {proses ? "Mengunggah…" : "Unggah berkas"}
        </Button>
      </div>
    </form>
  );
}
