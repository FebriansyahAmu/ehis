"use client";

// Kolom samping tab Alergi Kontras: rencana kontras dari Katalog Radiologi, alergi lain pasien, dan acuan
// yang dibuka seperlunya (derajat reaksi, zat pengganti, premedikasi, penanganan).

import type { ReactNode } from "react";
import { ChevronDown, Syringe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DERAJAT, DETAIL_REGIMEN, GEJALA, LABEL_JENIS, JENIS_REAKSI, REGIMEN, ZAT, zatPengganti } from "@/lib/radiologi/kontras/katalogKontras";
import type { RadAcuanDTO } from "@/lib/schemas/rad/radOrder";
import type { AlergiPasienDTO } from "@/lib/schemas/rad/kontras";
import { cn } from "@/lib/ui/utils";
import { labelKontras } from "../radDetail";
import { Bagian, LENCANA } from "./kontrasUi";
import { JadwalRegimen } from "./Skrining";

export function RencanaKontras({ acuan }: { acuan: readonly RadAcuanDTO[] }) {
  const pakai = acuan.filter((a) => a.kontras);
  return (
    <Bagian judul="Rencana kontras">
      {pakai.length === 0 ? <p className="text-xs text-muted-foreground">Menurut Katalog Radiologi, pemeriksaan ini tidak memakai kontras.</p> : (
        <ul className="divide-y divide-slate-100">
          {pakai.map((a) => (
            <li key={a.itemId} className="flex flex-col items-start gap-1.5 py-2.5 first:pt-0 last:pb-0">
              <p className="text-xs font-medium text-slate-900">{a.nama}</p>
              <Badge className={cn(LENCANA, "gap-1 bg-teal-50 text-teal-900 ring-teal-200 tabular-nums")}><Syringe aria-hidden="true" />{labelKontras(a.kontras!.jenis)}{a.kontras!.dosisMl && `, ${a.kontras!.dosisMl} mL`}</Badge>
              {a.kontras!.catatan && <p className="text-[11px] text-slate-600">{a.kontras!.catatan}</p>}
              {a.kontraindikasi.length > 0 && <p className="text-[11px] text-slate-600"><span className="font-medium text-slate-800">Kontraindikasi:</span> {a.kontraindikasi.join(", ")}</p>}
              {a.instruksiPasien && <p className="text-[11px] text-slate-600"><span className="font-medium text-slate-800">Instruksi pasien:</span> {a.instruksiPasien}</p>}
            </li>
          ))}
        </ul>
      )}
    </Bagian>
  );
}

export function AlergiLain({ alergi }: { alergi: readonly AlergiPasienDTO[] }) {
  return (
    <Bagian judul="Alergi lain pasien">
      {alergi.length === 0 ? <p className="text-xs text-muted-foreground">Belum ada yang tercatat.</p> : <>
        <ul className="flex flex-col gap-1.5">
          {alergi.map((a) => (
            <li key={a.allergen} className="text-xs text-slate-900">
              <span className="font-medium">{a.allergen}</span>
              <span className="text-[11px] text-slate-600">{a.reaksi.length > 0 && ` ${a.reaksi.join(", ").toLowerCase()}`}{a.derajat && ` (${a.derajat.toLowerCase()})`}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-muted-foreground">Alergi obat, makanan laut, dan povidon iodin tidak mengubah tindakan untuk kontras.</p>
      </>}
    </Bagian>
  );
}

const PENGGANTI = [...new Map(ZAT.filter((z) => z.kelompok && z.kelompok !== "MC" && z.kelompok !== "L").map((z) => [z.kelompok, z])).values()].map((z) => ({
  kunci: z.kelompok!,
  dari: ZAT.filter((x) => x.kelompok === z.kelompok).map((x) => x.nama).join(", "),
  ke: zatPengganti(z.golongan, [z.kode]).map((x) => x.nama).join(", "),
}));

export function Acuan() {
  return (
    <Bagian judul="Acuan">
      <div className="-my-1 divide-y divide-slate-100">
        <Lipat judul="Derajat reaksi">
          {DERAJAT.filter((d) => d !== "TidakDiketahui").map((d) => (
            <div key={d}>
              <p className="font-semibold text-slate-900">{d}</p>
              {JENIS_REAKSI.map((j) => (
                <p key={j}><span className="font-medium text-slate-800">{LABEL_JENIS[j]}:</span> {GEJALA.filter((g) => g.derajat === d && g.jenis === j).map((g) => g.label.toLowerCase()).join("; ")}</p>
              ))}
            </div>
          ))}
        </Lipat>
        <Lipat judul="Zat pengganti">
          {PENGGANTI.map((x) => <p key={x.kunci}><span className="font-medium text-slate-900">Setelah {x.dari}:</span> {x.ke}</p>)}
          <p className="text-muted-foreground">Mengurangi risiko, tidak menjamin bebas reaksi.</p>
        </Lipat>
        <Lipat judul="Premedikasi dewasa">
          <p>Pelengkap ganti zat pada riwayat reaksi berat. Tidak diperlukan untuk reaksi ringan atau fisiologis.</p>
          {REGIMEN.map((r) => <div key={r}><p className="mb-0.5 font-semibold text-slate-900">{DETAIL_REGIMEN[r].nama}</p><JadwalRegimen regimen={r} /></div>)}
        </Lipat>
        <Lipat judul="Bila terjadi reaksi">
          <p><span className="font-medium text-slate-900">Berat:</span> hentikan kontras, panggil tim resusitasi, adrenalin 0,5 mg IM untuk dewasa.</p>
          <p><span className="font-medium text-slate-900">Ringan:</span> observasi minimal 30 menit.</p>
          <p><span className="font-medium text-slate-900">Triptase:</span> 1 sampai 4 jam setelah gejala, ulangi minimal 24 jam setelah pulih.</p>
        </Lipat>
      </div>
      <p className="mt-2.5 text-[11px] text-muted-foreground">ESUR 2025 dan ACR. Ikuti protokol rumah sakit bila berbeda.</p>
    </Bagian>
  );
}

function Lipat({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex h-8 w-full items-center justify-between gap-2 rounded-md text-left text-xs font-medium text-slate-800 outline-none hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-ring">
        {judul}<ChevronDown aria-hidden="true" className="size-3.5 text-slate-400 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-2 pb-3 text-[11px] leading-relaxed text-slate-600">{children}</CollapsibleContent>
    </Collapsible>
  );
}
