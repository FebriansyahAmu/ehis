"use client";

// Langkah terakhir "Periksa & daftarkan": ringkasan per kelompok (Kunjungan · Penjamin · Rujukan) dengan
// tombol Ubah ke langkahnya, konfirmasi kelas kamar ≠ hak kelas (BPJS rawat inap — inline, bukan
// dialog kedua), lalu data SEP (PeriksaSep: kelompok + pratinjau payload) atau catatan SEP ditangguhkan.

import { ArrowLeftRight, BedDouble, Clock, Pencil, ShieldCheck, TriangleAlert } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { MEDAN_INPUT, Medan, SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Bagian, Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { PeriksaSep } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/PeriksaSep";
import type { GrupPeriksa } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/terbitSepTypes";
import type { SepDraft } from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import { cn } from "@/lib/ui/utils";
import { TandaPilih } from "./daftarShared";
import { labelKelas } from "@/lib/ruangan/jenisRuangan";
import type { KelasDecision, KelompokPeriksa, LangkahDaftar } from "./config";

export type { KelompokPeriksa };

function Kelompok({ k, onUbah }: { k: KelompokPeriksa; onUbah: (l: LangkahDaftar) => void }) {
  return (
    <section aria-label={k.judul} className="rounded-lg bg-white p-3 ring-1 ring-slate-200/70 ring-inset">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-[11px] font-medium text-slate-600">{k.judul}</h4>
        <Button type="button" variant="ghost" size="xs" onClick={() => onUbah(k.langkah)} className={cn(SENTUH, "h-6 text-emerald-800 hover:bg-emerald-50")}>
          <Pencil aria-hidden="true" />
          Ubah<span className="sr-only"> {k.judul.toLowerCase()}</span>
        </Button>
      </div>
      <dl className="mt-1.5 flex flex-col gap-1.5">
        {k.baris.map((r) => (
          <div key={r.label} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2 text-xs">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className="text-slate-900 tabular-nums wrap-break-word">{r.nilai}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function KonfirmasiKelas({
  b, hak, kamar, value, onChange, galat,
}: {
  b: string;
  hak: string;
  kamar: string;
  value: KelasDecision | null;
  onChange: (v: KelasDecision) => void;
  galat?: string;
}) {
  const mode = value ? (value.titipan ? "titipan" : "beda") : "";
  const hakL = labelKelas(hak);
  const kamarL = labelKelas(kamar);
  const opsi = [
    { v: "titipan", ikon: BedDouble, judul: "Titipan", ket: `Kamar ${hakL} penuh — tagihan tetap mengikuti hak ${hakL}.` },
    { v: "beda", ikon: ArrowLeftRight, judul: "Beda kelas disengaja", ket: `Naik / turun kelas atas permintaan — tagihan mengikuti kamar ${kamarL}.` },
  ];

  return (
    <Bagian
      id={`${b}-h-kelas`}
      ikon={TriangleAlert}
      nada="amber"
      judul="Kelas kamar berbeda dengan hak kelas"
      ket={<>Hak peserta <span className="font-semibold text-slate-900">{hakL}</span> · kamar terpilih <span className="font-semibold text-slate-900">{kamarL}</span>. Tentukan statusnya sebelum mendaftarkan.</>}
    >
      <fieldset id={`${b}-kelas`} className="flex min-w-0 flex-col gap-1.5">
        <legend id={`${b}-kelas-legend`} className="mb-1 text-[11px] font-medium text-slate-600">
          Status kelas<span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>
        </legend>
        <RadioGroup
          value={mode}
          onValueChange={(v) => onChange(v === "titipan" ? { titipan: true, alasan: value?.alasan ?? "Kelas hak penuh" } : { titipan: false })}
          aria-labelledby={`${b}-kelas-legend`}
          aria-required
          aria-invalid={galat && !value ? true : undefined}
          aria-describedby={galat && !value ? `${b}-kelas-galat` : undefined}
          className="grid gap-2 @md:grid-cols-2"
        >
          {opsi.map((o) => (
            <RadioGroupPrimitive.Item
              key={o.v}
              value={o.v}
              className={cn(
                "group/opsi flex min-w-0 items-start gap-2.5 rounded-lg bg-white p-2.5 text-left ring-1 ring-slate-200 ring-inset transition-colors",
                "hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                "data-[state=checked]:bg-emerald-50/70 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-500",
              )}
            >
              <o.ikon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-500 group-data-[state=checked]/opsi:text-emerald-700" />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-slate-900">{o.judul}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{o.ket}</span>
              </span>
              <TandaPilih />
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroup>
        {galat && !value && <p id={`${b}-kelas-galat`} className="text-[11px] text-rose-700">{galat}</p>}
      </fieldset>
      {value?.titipan && (
        <Medan id={`${b}-alasanTitipan`} label="Alasan titipan" wajib galat={galat} className="@lg:max-w-sm">
          {(desc, salah) => (
            <Input
              id={`${b}-alasanTitipan`}
              value={value.alasan ?? ""}
              onChange={(e) => onChange({ titipan: true, alasan: e.target.value })}
              maxLength={200}
              autoComplete="off"
              aria-invalid={salah}
              aria-describedby={desc}
              className={MEDAN_INPUT}
            />
          )}
        </Medan>
      )}
    </Bagian>
  );
}

export function LangkahPeriksa({
  b, demo, kelompok, onUbah, kelas, sep, booking,
}: {
  b: string;
  demo: boolean;
  kelompok: KelompokPeriksa[];
  onUbah: (l: LangkahDaftar) => void;
  kelas: { hak: string; kamar: string; value: KelasDecision | null; onChange: (v: KelasDecision) => void; galat?: string } | null;
  /** null = bukan BPJS. */
  sep: { terbit: boolean; grup: GrupPeriksa[]; draft: SepDraft } | null;
  booking: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {demo && (
        <Catatan nada="rose" ikon={TriangleAlert} judul="Pasien contoh">
          Pasien ini data contoh (bukan dari database) — pendaftaran tidak bisa dikirim ke server.
        </Catatan>
      )}

      {kelas && <KonfirmasiKelas b={b} {...kelas} />}

      <div className="grid gap-3 @2xl:grid-cols-2">
        {kelompok.map((k) => <Kelompok key={k.judul} k={k} onUbah={onUbah} />)}
      </div>

      {sep &&
        (sep.terbit ? (
          <Bagian id={`${b}-h-sep`} ikon={ShieldCheck} judul="SEP yang akan diterbitkan" nada="emerald" ket="Diterbitkan bersamaan dengan pendaftaran kunjungan.">
            <PeriksaSep grup={sep.grup} draft={sep.draft} onUbah={() => onUbah("sep")} />
          </Bagian>
        ) : (
          <Catatan nada="slate" ikon={Clock} judul={booking ? "SEP diterbitkan pada hari kunjungan" : "SEP ditangguhkan"}>
            {booking
              ? "Saat check-in, pasien diarahkan ke loket admisi. SEP diterbitkan di sana dari tab Ubah Penjamin."
              : "Kunjungan didaftarkan dengan penjamin BPJS tanpa SEP. Terbitkan nanti dari tab Ubah Penjamin di detail kunjungan."}
          </Catatan>
        ))}
    </div>
  );
}
