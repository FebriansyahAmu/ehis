"use client";

import { useCallback, useState } from "react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { LABEL_SEBAB } from "@/lib/akses/darurat";
import { labelBagian } from "@/lib/akses/labelBagian";
import { listAksesDarurat, type AksesDaruratDTO } from "@/lib/api/akses/akses";
import { LABEL_AREA } from "@/lib/kunjungan/areaRawat";
import { cn } from "@/lib/ui/utils";
import { formatJam, formatWaktu } from "./jejakAksesShared";
import { JejakKosong, OPSI_RENTANG, SEL, TabelJejak, type Rentang } from "./TabelJejak";

const KOLOM = ["Petugas", "Pasien", "Area pasien", "Alasan", "Berlaku", "Yang dibuka dan ditulis"];

export function AksesDarurat() {
  const [hari, setHari] = useState<Rentang>("30");
  const { data, galat, memuat, muat } = useMuat<AksesDaruratDTO[]>(
    useCallback((signal) => listAksesDarurat(Number(hari), signal), [hari]),
  );

  return (
    <div className="space-y-3">
      <Segmen label="Rentang waktu" value={hari} onChange={setHari} opsi={OPSI_RENTANG} />
      {galat && <GalatSederhana judul="Daftar akses darurat belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />}
      {data ? <Daftar data={data} hari={hari} memuat={memuat} /> : !galat && <Skeleton className="h-48 rounded-lg" />}
    </div>
  );
}

function Daftar({ data, hari, memuat }: { data: AksesDaruratDTO[]; hari: Rentang; memuat: boolean }) {
  if (data.length === 0) {
    return <JejakKosong judul="Tidak ada akses darurat" ket={`Dalam ${hari} hari terakhir, tidak ada petugas yang membuka pasien lewat akses darurat.`} memuat={memuat} />;
  }
  return (
    <TabelJejak judul="Petugas yang membuka pasien lewat akses darurat" kolom={KOLOM} memuat={memuat}>
      {data.map((d) => (
        <tr key={d.id}>
          <th scope="row" className={cn(SEL, "font-semibold text-slate-900")}>{d.petugas}</th>
          <td className={SEL}>
            <span className="block text-slate-900">{d.pasien.nama ?? "Data pasien tidak ada"}</span>
            {d.pasien.noRm && <span className="text-[11px] text-slate-500 tabular-nums">{d.pasien.noRm}</span>}
          </td>
          <td className={SEL}><Badge variant="outline" className="bg-slate-50">{LABEL_AREA[d.area]}</Badge></td>
          <td className={cn(SEL, "max-w-64 text-slate-700")}>
            <span className="block font-medium text-slate-900">{LABEL_SEBAB[d.sebab].label}</span>
            {d.keterangan}
          </td>
          <td className={cn(SEL, "whitespace-nowrap text-slate-700 tabular-nums")}>{formatWaktu(d.mulai)} – {formatJam(d.berakhir)}</td>
          <td className={cn(SEL, "max-w-72 text-slate-700")}>{d.bagian.length > 0 ? d.bagian.map(labelBagian).join(", ") : "Belum membuka apa pun"}</td>
        </tr>
      ))}
    </TabelJejak>
  );
}
