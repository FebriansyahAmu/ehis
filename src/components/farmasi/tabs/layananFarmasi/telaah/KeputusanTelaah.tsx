"use client";

// Panel keputusan telaah (lengket di wadah lebar): ringkasan syarat yang bisa diklik → fokus ke
// butir kosong, pilihan Setujui / Kembalikan (radio), alasan wajib saat dikembalikan, catatan,
// lalu Simpan. Tombol simpan tidak dinonaktifkan untuk memblokir validasi — galat ditampilkan
// & fokus dipindah; tombol hanya terkunci selama permintaan berjalan.

import { CheckCircle2, CornerUpLeft, Loader2, UserCheck } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { cn } from "@/lib/ui/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { SyaratBaris } from "../layananShared";

export type HasilTelaah = "Disetujui" | "Dikembalikan";

export interface SyaratTelaah {
  key: string;
  label: string;
  n: number;
  total: number;
  onPilih: () => void;
}

const PILIHAN: { value: HasilTelaah; label: string; ket: string; ikon: typeof CheckCircle2; aktif: string }[] = [
  { value: "Disetujui",    label: "Setujui",              ket: "Lanjut ke penyiapan obat",   ikon: CheckCircle2, aktif: "data-[state=checked]:border-emerald-500 data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-900" },
  { value: "Dikembalikan", label: "Kembalikan ke dokter", ket: "Resep perlu diperbaiki",     ikon: CornerUpLeft, aktif: "data-[state=checked]:border-rose-400 data-[state=checked]:bg-rose-50 data-[state=checked]:text-rose-900" },
];

export default function KeputusanTelaah({
  prefix, syarat, hasil, onHasil, alasan, onAlasan, catatan, onCatatan,
  galatHasil, galatAlasan, galatSyarat, apoteker, sibuk, onSimpan,
}: {
  prefix: string;
  syarat: SyaratTelaah[];
  hasil: HasilTelaah | null;
  onHasil: (v: HasilTelaah) => void;
  alasan: string;
  onAlasan: (v: string) => void;
  catatan: string;
  onCatatan: (v: string) => void;
  galatHasil: boolean;
  galatAlasan: boolean;
  galatSyarat: boolean;
  apoteker: string;
  sibuk: boolean;
  onSimpan: () => void;
}) {
  const semuaLengkap = syarat.every((s) => s.n >= s.total);
  const idHasil = `${prefix}-hasil`;
  const idAlasan = `${prefix}-alasan`;

  return (
    <section aria-labelledby={`${prefix}-keputusan`} className="rounded-xl border border-slate-200 bg-white @4xl:sticky @4xl:top-4">
      <header className="border-b border-slate-100 px-4 py-3">
        <h3 id={`${prefix}-keputusan`} className="text-sm font-semibold text-slate-900">Keputusan telaah</h3>
        <p className="mt-0.5 text-xs text-slate-500">Setujui hanya bila semua aspek terpenuhi.</p>
      </header>

      <div className="space-y-4 p-4">
        <div>
          <p className="mb-1 text-[11px] font-medium text-slate-500">Kelengkapan</p>
          <ul className="-mx-1.5">
            {syarat.map((s) => (
              <SyaratBaris key={s.key} ok={s.n >= s.total} keterangan={`${s.n}/${s.total}`} onPilih={s.onPilih}>
                {s.label}
              </SyaratBaris>
            ))}
          </ul>
          {galatSyarat && !semuaLengkap && (
            <p role="alert" className="mt-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] text-amber-900">
              Lengkapi butir yang belum dicentang, atau pilih “Kembalikan ke dokter”.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <p id={idHasil} className="text-[11px] font-medium text-slate-500">
            Hasil <span aria-hidden="true" className="text-rose-600">*</span>
          </p>
          <RadioGroupPrimitive.Root
            aria-labelledby={idHasil}
            aria-required
            aria-invalid={galatHasil || undefined}
            aria-describedby={galatHasil ? `${idHasil}-galat` : undefined}
            value={hasil ?? ""}
            onValueChange={(v) => onHasil(v as HasilTelaah)}
            className="grid gap-1.5"
          >
            {PILIHAN.map((p) => (
              <RadioGroupPrimitive.Item
                key={p.value}
                id={`${prefix}-hasil-${p.value}`}
                value={p.value}
                className={cn(
                  SENTUH,
                  "flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-left text-slate-700 transition-colors outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring",
                  galatHasil && "border-amber-300",
                  p.aktif,
                )}
              >
                <p.ikon aria-hidden="true" className="size-4 shrink-0 opacity-70" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold">{p.label}</span>
                  <span className="block text-[11px] opacity-75">{p.ket}</span>
                </span>
              </RadioGroupPrimitive.Item>
            ))}
          </RadioGroupPrimitive.Root>
          {galatHasil && <p id={`${idHasil}-galat`} className="text-[11px] text-rose-700">Pilih hasil telaah.</p>}
        </div>

        {hasil === "Dikembalikan" && (
          <div className="space-y-1">
            <Label htmlFor={idAlasan} className="text-[11px] text-slate-600">
              Alasan dikembalikan <span aria-hidden="true" className="text-rose-600">*</span>
            </Label>
            <Textarea
              id={idAlasan}
              required
              value={alasan}
              onChange={(e) => onAlasan(e.target.value)}
              aria-invalid={galatAlasan || undefined}
              aria-describedby={`${idAlasan}-bantu`}
              placeholder="Mis. dosis melebihi batas untuk fungsi ginjal pasien"
              className="min-h-16 md:text-xs"
            />
            <p id={`${idAlasan}-bantu`} className={cn("text-[11px]", galatAlasan ? "text-rose-700" : "text-slate-500")}>
              {galatAlasan ? "Tuliskan alasan agar dokter tahu yang perlu diperbaiki." : "Dikirim ke dokter penulis resep."}
            </p>
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor={`${prefix}-catatan`} className="text-[11px] text-slate-600">Catatan apoteker <span className="font-normal text-slate-400">· opsional</span></Label>
          <Textarea
            id={`${prefix}-catatan`}
            value={catatan}
            onChange={(e) => onCatatan(e.target.value)}
            placeholder="Rekomendasi, hasil konfirmasi ke dokter, dll."
            className="min-h-14 md:text-xs"
          />
        </div>

        <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <UserCheck aria-hidden="true" className="size-3.5" />
          Dicatat atas nama <span className="font-medium text-slate-700">{apoteker || "akun login"}</span>
        </p>

        <Button type="button" size="xs" className="w-full" disabled={sibuk} onClick={onSimpan}>
          {sibuk ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
          {sibuk ? "Menyimpan…" : "Simpan hasil telaah"}
        </Button>
      </div>
    </section>
  );
}
