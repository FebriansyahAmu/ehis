"use client";

// Kartu & baris pasien census Rawat Inap. Satu tujuan per pasien (rekam medis) lewat pola
// "stretched link" pada nama, sehingga seluruh kartu/baris bisa diklik tanpa membungkus konten
// panjang di dalam satu tautan. Status dibawa lencana kecil; warna kelas hanya titik identitas.

import Link from "next/link";
import { ArrowLeftRight, CalendarDays, Clock, Stethoscope } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { Badge } from "@/components/ui/badge";
import { alamatRekam } from "@/lib/kunjungan/alamatRekam";
import { cn } from "@/lib/ui/utils";
import type { RawatInapPatient, RIKelas } from "@/lib/data";
import { KelasChip } from "@/components/shared/bed/KelasChip";
import { NADA_KELAS } from "@/components/shared/bed/nadaBed";
import { RI_PENJAMIN_LABEL, fmtTgl, inisial, isToday } from "./riLandingShared";

function useAlamatRekam({ id, diIntensif }: RawatInapPatient): string {
  const bolehIntensif = useCan()("clinical.intensif", "read");
  return alamatRekam(diIntensif && bolehIntensif ? "Intensif" : "RawatInap", id);
}

function TautanRekam({ p, className }: { p: RawatInapPatient; className: string }) {
  return <Link href={useAlamatRekam(p)} className={className}>{p.name}</Link>;
}

/** Lencana status: pulang hari ini (emerald) · selesai (slate) · di ruangan intensif (garis) · baru masuk hari ini (sky). */
export function StatusPasien({ p }: { p: RawatInapPatient }) {
  if (p.status === "Pulang Hari Ini") return <Badge className="h-5 bg-emerald-100 px-1.5 text-[10px] font-medium text-emerald-800">Pulang hari ini</Badge>;
  if (p.status === "Selesai") return <Badge className="h-5 bg-slate-100 px-1.5 text-[10px] font-medium text-slate-600">Selesai</Badge>;
  if (p.diIntensif) return <Badge variant="outline" className="h-5 border-slate-300 px-1.5 text-[10px] font-medium text-slate-700">Di {NADA_KELAS[p.kelas].label}</Badge>;
  if (isToday(p.admitDate)) return <Badge className="h-5 bg-sky-100 px-1.5 text-[10px] font-medium text-sky-800">Baru masuk</Badge>;
  return null;
}

function Titipan({ p }: { p: RawatInapPatient }) {
  if (!p.titipan) return null;
  const hak = p.kelasHak ? NADA_KELAS[p.kelasHak as RIKelas]?.label ?? p.kelasHak : null;
  return (
    <Badge className="h-5 gap-1 bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800" title={hak ? `Pasien titipan — tagihan mengikuti hak ${hak}` : "Pasien titipan"}>
      <ArrowLeftRight aria-hidden="true" /> Titipan
    </Badge>
  );
}

const selesai = (p: RawatInapPatient) => p.status === "Selesai" || p.status === "Pulang Hari Ini";

export function KartuPasien({ p }: { p: RawatInapPatient }) {
  return (
    <article
      aria-labelledby={`pasien-${p.id}`}
      className={cn(
        "relative flex h-full flex-col rounded-xl bg-white shadow-xs ring-1 ring-transparent transition-[box-shadow,background-color]",
        "has-[a:hover]:shadow-md has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-emerald-500/70",
      )}
    >
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
            selesai(p) ? "bg-slate-100 text-slate-500" : "bg-emerald-100 text-emerald-800",
          )}
        >
          {inisial(p.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`pasien-${p.id}`} className="truncate text-[13px] font-semibold text-slate-900">
            <TautanRekam p={p} className="outline-none after:absolute after:inset-0 after:rounded-xl" />
          </h3>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {p.noRM} · {p.gender === "L" ? "L" : "P"} · {p.age} th
          </p>
        </div>
        <StatusPasien p={p} />
      </header>

      <div className="flex flex-wrap items-center gap-1.5 px-3.5 pt-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px]">
          <KelasChip kelas={p.kelas} />
          <span className="font-semibold text-slate-900 tabular-nums">{p.noBed}</span>
        </span>
        <span className="min-w-0 truncate text-[11px] text-slate-500">{p.ruangan}</span>
        <Titipan p={p} />
      </div>

      <div className="flex-1 px-3.5 pt-2.5">
        <p className="line-clamp-2 text-xs font-medium text-slate-800">{p.diagnosis}</p>
        <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
          ICD-10 {p.kodeIcd} · {RI_PENJAMIN_LABEL[p.penjamin]}
        </p>
      </div>

      <footer className="mt-3 flex items-center gap-2 border-t border-slate-100 px-3.5 py-2 text-[11px]">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-slate-600">
          <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate">{p.dpjp}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-slate-500 tabular-nums" title={`Masuk ${fmtTgl(p.admitDate)}`}>
          <Clock aria-hidden="true" className="size-3 text-slate-400" />
          {selesai(p) ? fmtTgl(p.admitDate) : <>Hari ke-<span className="font-semibold text-slate-800">{p.hariKe}</span></>}
        </span>
      </footer>
    </article>
  );
}

/** Tampilan daftar (tabel padat). Kolom sekunder disembunyikan mengikuti lebar wadah. */
export function TabelPasien({ rows }: { rows: RawatInapPatient[] }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-xs">
      <table className="w-full text-left text-xs">
        <caption className="sr-only">Daftar pasien rawat inap</caption>
        <thead className="bg-slate-50 text-[11px] text-slate-500">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Pasien</th>
            <th scope="col" className="px-3 py-2 font-medium">Bed</th>
            <th scope="col" className="hidden px-3 py-2 font-medium @3xl:table-cell">Diagnosis masuk</th>
            <th scope="col" className="hidden px-3 py-2 font-medium @4xl:table-cell">DPJP</th>
            <th scope="col" className="hidden px-3 py-2 font-medium @5xl:table-cell">Penjamin</th>
            <th scope="col" className="px-3 py-2 font-medium">Masuk</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((p) => (
            <tr key={p.id} className="relative transition-colors has-[a:hover]:bg-slate-50 has-[a:focus-visible]:bg-emerald-50/60">
              <td className="px-3 py-2">
                <div className="flex items-center gap-2">
                  <TautanRekam p={p} className="truncate font-semibold text-slate-900 outline-none after:absolute after:inset-0" />
                  <StatusPasien p={p} />
                  <Titipan p={p} />
                </div>
                <p className="text-[11px] text-slate-500 tabular-nums">{p.noRM} · {p.gender === "L" ? "L" : "P"} · {p.age} th</p>
              </td>
              <td className="px-3 py-2">
                <p className="font-semibold text-slate-900 tabular-nums">{p.noBed}</p>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span aria-hidden="true" className={cn("size-1.5 rounded-full", NADA_KELAS[p.kelas].dot)} />
                  <span className="truncate">{NADA_KELAS[p.kelas].label} · {p.ruangan}</span>
                </p>
              </td>
              <td className="hidden max-w-72 px-3 py-2 @3xl:table-cell">
                <p className="truncate text-slate-800">{p.diagnosis}</p>
                <p className="text-[11px] text-slate-500 tabular-nums">{p.kodeIcd}</p>
              </td>
              <td className="hidden max-w-52 truncate px-3 py-2 text-slate-700 @4xl:table-cell">{p.dpjp}</td>
              <td className="hidden px-3 py-2 text-slate-700 @5xl:table-cell">{RI_PENJAMIN_LABEL[p.penjamin]}</td>
              <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                <p className="flex items-center gap-1 text-slate-700">
                  <CalendarDays aria-hidden="true" className="size-3 text-slate-400" />
                  {fmtTgl(p.admitDate)}
                </p>
                {!selesai(p) && <p className="text-[11px] text-slate-500">Hari ke-{p.hariKe}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
