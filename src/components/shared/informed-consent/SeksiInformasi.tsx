"use client";

// Seksi 2 — Pemberian informasi: tabel "Jenis informasi · Isi informasi · Tanda" (format lazim RS)
// dengan butir UU 17/2023 Ps. 293 (3) a–g + tata cara (PMK 290/2008) + biaya (Ps. 294).
// Tiap butir punya tanda "Dipahami" = paraf penerima informasi; mengubah isi menghapus tanda itu.

import { Check, ListChecks, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { AutoTextarea } from "@/components/shared/medical-records/cppt/AutoTextarea";
import { BUTIR_INFORMASI, ISI_MAKS, type FieldIc, type KodeButir } from "@/lib/informed-consent/aturanIc";
import { Galat, SENTUH, Seksi, idField, idGalat } from "./icUi";
import type { IsianIc } from "./icForm";

export interface SeksiInformasiProps {
  idDasar: string;
  isian: IsianIc;
  ubah: (patch: Partial<IsianIc>, field?: FieldIc) => void;
  galat: Partial<Record<FieldIc, string>>;
  /** Diagnosa kunjungan ("I21.0 — STEMI anterior") — saran isi butir diagnosis. */
  diagnosa: string[];
}

function tambahkan(isi: string, frasa: string): string {
  const t = isi.trimEnd();
  if (!t) return frasa;
  if (t.toLowerCase().includes(frasa.toLowerCase())) return isi;
  return /[.,;:]$/.test(t) ? `${t} ${frasa}` : `${t}, ${frasa}`;
}

export function SeksiInformasi({ idDasar, isian, ubah, galat, diagnosa }: SeksiInformasiProps) {
  const setButir = (kode: KodeButir, nilai: { isi: string; dipahami: boolean }) =>
    ubah({ informasi: { ...isian.informasi, [kode]: nilai } }, `informasi.${kode}`);

  const wajib = BUTIR_INFORMASI.filter((b) => b.wajib);
  const terisiWajib = wajib.filter((b) => isian.informasi[b.kode].isi.trim()).length;
  const terisi = BUTIR_INFORMASI.filter((b) => isian.informasi[b.kode].isi.trim());
  const dipahami = terisi.filter((b) => isian.informasi[b.kode].dipahami).length;
  const semuaDipahami = terisi.length > 0 && dipahami === terisi.length;

  const tandaiSemua = () => {
    const next = { ...isian.informasi };
    for (const b of terisi) next[b.kode] = { ...next[b.kode], dipahami: true };
    ubah({ informasi: next });
  };

  return (
    <Seksi
      nomor={2}
      judul="Pemberian informasi"
      ket={<>Jelaskan tiap butir kepada pasien/keluarga, lalu tandai <strong className="font-medium text-slate-700">Dipahami</strong> setelah penerima informasi menyatakan mengerti.</>}
      aksi={
        <div className="flex items-center gap-2">
          <span className="text-[11px] tabular-nums text-slate-500">
            Wajib {terisiWajib}/{wajib.length} · Dipahami {dipahami}/{terisi.length}
          </span>
          <Button
            type="button" size="xs" variant="outline" className={SENTUH}
            onClick={tandaiSemua} disabled={!terisi.length || semuaDipahami}
          >
            <ListChecks aria-hidden /> Tandai semua dipahami
          </Button>
        </div>
      }
    >
      <ol className="flex flex-col divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
        {BUTIR_INFORMASI.map((b, idx) => {
          const f: FieldIc = `informasi.${b.kode}`;
          const nilai = isian.informasi[b.kode];
          const g = galat[f];
          const kosong = !nilai.isi.trim();
          const saran = b.kode === "diagnosis" ? diagnosa : (b.saran ?? []);
          return (
            <li key={b.kode} className={cn("grid gap-2 px-3 py-2.5 @3xl:grid-cols-[11.5rem_minmax(0,1fr)_auto] @3xl:items-start", g && "bg-red-50/40")}>
              <div className="flex min-w-0 items-start gap-2">
                <span aria-hidden className="mt-px w-4 shrink-0 text-right text-[11px] font-medium tabular-nums text-slate-400">{idx + 1}</span>
                <div className="min-w-0">
                  <label htmlFor={idField(idDasar, f)} className="text-[12px] font-medium leading-snug text-slate-800">
                    {b.label}
                    {b.wajib && <span aria-hidden="true" className="text-red-600">*</span>}
                  </label>
                  {b.dasar && <p className="text-[10px] text-slate-400">{b.dasar}</p>}
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-1.5">
                <AutoTextarea
                  id={idField(idDasar, f)}
                  value={nilai.isi}
                  maxLength={ISI_MAKS}
                  required={b.wajib}
                  aria-invalid={!!g || undefined}
                  aria-describedby={g ? idGalat(idDasar, f) : undefined}
                  onChange={(e) => setButir(b.kode, { isi: e.target.value, dipahami: false })}
                  placeholder={b.petunjuk}
                  rows={1}
                  className={cn(
                    "min-h-8 max-h-48 rounded-md border bg-white px-2.5 py-1.5 text-[12.5px] leading-snug text-slate-900 outline-none transition-colors placeholder:text-slate-400",
                    "focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1",
                    g ? "border-red-300" : "border-slate-200",
                  )}
                />
                {saran.length > 0 && (
                  <div className="flex flex-wrap gap-1" aria-label={`Saran isi ${b.label}`}>
                    {saran.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setButir(b.kode, { isi: tambahkan(nilai.isi, s), dipahami: false })}
                        className={cn(SENTUH, "inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] text-slate-600 transition-colors hover:bg-sky-50 hover:text-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500")}
                      >
                        <Plus aria-hidden className="size-2.5" />{s}
                      </button>
                    ))}
                  </div>
                )}
                <Galat id={idGalat(idDasar, f)} pesan={g} />
              </div>

              <button
                type="button"
                aria-pressed={nilai.dipahami}
                disabled={kosong}
                onClick={() => setButir(b.kode, { ...nilai, dipahami: !nilai.dipahami })}
                className={cn(
                  SENTUH,
                  "inline-flex h-6 items-center justify-center gap-1 self-start rounded-md px-2 text-[11px] font-medium ring-1 transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-40",
                  nilai.dipahami
                    ? "bg-emerald-600 text-white ring-emerald-600 hover:bg-emerald-700"
                    : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50",
                )}
              >
                <Check aria-hidden className="size-3" strokeWidth={nilai.dipahami ? 3 : 2} />
                Dipahami
                <span className="sr-only"> — {b.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </Seksi>
  );
}
