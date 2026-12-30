"use client";

import { useCallback, useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, UserCheck } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { useCan } from "@/components/auth/Can";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { listLuarArea, type LuarAreaDTO } from "@/lib/api/audit/aksesRekamMedis";
import { LABEL_AREA } from "@/lib/kunjungan/areaRawat";
import { cn } from "@/lib/ui/utils";
import { formatWaktu } from "./jejakAksesShared";

const RENTANG = ["7", "30", "90"] as const;
type Rentang = (typeof RENTANG)[number];

const KOLOM = ["Petugas", "Unit kerja di akun", "Area pasien", "Kunjungan dibuka", "Kunjungan ditulis", "Terakhir"];
const SEL = "border-b border-slate-100 px-3 py-2 align-top";

export function LuarArea() {
  const can = useCan();
  const [hari, setHari] = useState<Rentang>("30");
  const { data, galat, memuat, muat } = useMuat<LuarAreaDTO[]>(
    useCallback((signal) => listLuarArea(Number(hari), signal), [hari]),
  );

  return (
    <div className="space-y-3">
      <Catatan>
        <p>
          Petugas di daftar ini membuka atau menulis rekam medis pasien yang sedang dirawat di luar area kerjanya.
          Aksesnya masih diizinkan. Kalau mereka memang bertugas di area itu, tambahkan unit kerjanya di Pengguna
          sebelum pembatasan akses diaktifkan.
        </p>
      </Catatan>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmen
          label="Rentang waktu"
          value={hari}
          onChange={setHari}
          opsi={RENTANG.map((value) => ({ value, label: `${value} hari terakhir` }))}
        />
        {can("master.pengguna", "read") && (
          <Button asChild variant="outline" size="xs" className={cn(SENTUH, "bg-white")}>
            <Link href="/ehis-master/pengguna">
              Buka Pengguna
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>

      {galat && <GalatSederhana judul="Daftar akses di luar area belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />}
      {data ? <Daftar data={data} hari={hari} memuat={memuat} /> : !galat && <Skeleton className="h-48 rounded-lg" />}
    </div>
  );
}

function Daftar({ data, hari, memuat }: { data: LuarAreaDTO[]; hari: Rentang; memuat: boolean }) {
  const idJudul = useId();
  if (data.length === 0) {
    return (
      <Empty className={cn("rounded-lg bg-white py-10", memuat && "opacity-60")}>
        <EmptyHeader>
          <EmptyMedia variant="icon"><UserCheck aria-hidden="true" /></EmptyMedia>
          <EmptyTitle className="text-sm">Tidak ada akses di luar area</EmptyTitle>
          <EmptyDescription className="text-xs">
            Dalam {hari} hari terakhir, semua petugas hanya membuka pasien di area kerjanya.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <div
      role="region"
      aria-labelledby={idJudul}
      tabIndex={0}
      className={cn(
        "relative max-h-[70vh] overflow-auto rounded-lg border border-slate-200 bg-white outline-none focus-visible:ring-2 focus-visible:ring-ring",
        memuat && "opacity-60",
      )}
    >
      <table className="w-full min-w-3xl border-separate border-spacing-0 text-left text-xs">
        <caption id={idJudul} className="sr-only">Petugas yang membuka pasien di luar area kerjanya</caption>
        <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] text-slate-600">
          <tr>
            {KOLOM.map((kolom) => (
              <th key={kolom} scope="col" className="border-b border-slate-200 px-3 py-2 font-medium whitespace-nowrap">{kolom}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((b) => (
            <tr key={`${b.pegawaiId}-${b.area}`}>
              <th scope="row" className={cn(SEL, "font-normal")}>
                <span className="block font-semibold text-slate-900">{b.nama}</span>
                {b.nip && <span className="text-[11px] text-slate-500 tabular-nums">NIP {b.nip}</span>}
              </th>
              <td className={cn(SEL, "text-slate-700")}>{b.unitKerja ?? "Belum diisi"}</td>
              <td className={SEL}><Badge variant="outline" className="bg-slate-50">{LABEL_AREA[b.area]}</Badge></td>
              <td className={cn(SEL, "text-slate-700 tabular-nums")}>{b.kunjungan}</td>
              <td className={cn(SEL, "tabular-nums", b.kunjunganDitulis > 0 ? "font-semibold text-amber-800" : "text-slate-500")}>{b.kunjunganDitulis}</td>
              <td className={cn(SEL, "whitespace-nowrap text-slate-700 tabular-nums")}>{formatWaktu(b.terakhir)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
