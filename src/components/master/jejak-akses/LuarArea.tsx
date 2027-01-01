"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { listLuarArea, type LuarAreaDTO } from "@/lib/api/audit/aksesRekamMedis";
import { LABEL_AREA } from "@/lib/kunjungan/areaRawat";
import { cn } from "@/lib/ui/utils";
import { formatWaktu } from "./jejakAksesShared";
import { KartuPenegakan } from "./KartuPenegakan";
import { JejakKosong, OPSI_RENTANG, SEL, TabelJejak, type Rentang } from "./TabelJejak";

const KOLOM = ["Petugas", "Unit kerja di akun", "Area pasien", "Kunjungan dibuka", "Kunjungan ditulis", "Terakhir"];

const TAUTAN = [
  { resource: "master.pengguna", label: "Buka Pengguna", href: "/ehis-master/pengguna" },
  { resource: "master.mapping", label: "Buka SDM Assignment", href: "/ehis-master/mapping?sub=sdm" },
];

export function LuarArea() {
  const can = useCan();
  const [hari, setHari] = useState<Rentang>("30");
  const { data, galat, memuat, muat } = useMuat<LuarAreaDTO[]>(
    useCallback((signal) => listLuarArea(Number(hari), signal), [hari]),
  );

  return (
    <div className="space-y-3">
      <KartuPenegakan jumlahPetugas={data && new Set(data.map(({ pegawaiId }) => pegawaiId)).size} hari={hari} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmen label="Rentang waktu" value={hari} onChange={setHari} opsi={OPSI_RENTANG} />
        <div className="flex flex-wrap gap-1.5">
          {TAUTAN.filter(({ resource }) => can(resource, "read")).map(({ label, href }) => (
            <Button key={href} asChild variant="outline" size="xs" className={cn(SENTUH, "bg-white")}>
              <Link href={href}>{label} <ArrowUpRight aria-hidden="true" /></Link>
            </Button>
          ))}
        </div>
      </div>

      {galat && <GalatSederhana judul="Daftar akses di luar area belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />}
      {data ? <Daftar data={data} hari={hari} memuat={memuat} /> : !galat && <Skeleton className="h-48 rounded-lg" />}
    </div>
  );
}

function Daftar({ data, hari, memuat }: { data: LuarAreaDTO[]; hari: Rentang; memuat: boolean }) {
  if (data.length === 0) {
    return <JejakKosong judul="Tidak ada akses di luar area" ket={`Dalam ${hari} hari terakhir, semua petugas hanya membuka pasien di area kerjanya.`} memuat={memuat} />;
  }
  return (
    <TabelJejak judul="Petugas yang membuka pasien di luar area kerjanya" kolom={KOLOM} memuat={memuat}>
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
    </TabelJejak>
  );
}
