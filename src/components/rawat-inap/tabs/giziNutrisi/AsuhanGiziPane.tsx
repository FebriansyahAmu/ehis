"use client";

// Sub-tab Asuhan gizi: catatan PAGT (ADIME) dietisien, terbaru di atas. Catatan tak diubah —
// perkembangan ditulis sebagai catatan baru (jejak medikolegal utuh).

import type { ReactNode } from "react";
import { ChevronDown, ClipboardList, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { GLIM_ETIOLOGI, GLIM_FENOTIP } from "@/lib/gizi/katalogGizi";
import type { AsuhanGiziDTO } from "@/lib/schemas/gizi/giziNutrisi";
import { Baris, Lencana, fmtAngka, fmtWaktu } from "./giziUi";

const FMT_TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" });

function Seksi({ huruf, judul, children }: { huruf: string; judul: string; children: ReactNode }) {
  return (
    <section className="grid gap-1">
      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
        <span aria-hidden="true" className="flex size-4 items-center justify-center rounded bg-emerald-50 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">{huruf}</span>
        {judul}
      </h4>
      <dl className="divide-y divide-slate-100 pl-5">{children}</dl>
    </section>
  );
}

export function LencanaGlim({ a }: { a: Pick<AsuhanGiziDTO, "malnutrisi" | "keparahan"> }) {
  if (!a.malnutrisi) return <Lencana nada="aman">Tidak malnutrisi (GLIM)</Lencana>;
  return <Lencana nada={a.keparahan === "berat" ? "bahaya" : "waspada"}>Malnutrisi {a.keparahan ?? ""}</Lencana>;
}

function KartuAsuhan({ a, terbuka }: { a: AsuhanGiziDTO; terbuka: boolean }) {
  const fen = GLIM_FENOTIP.filter((k) => a.glimFenotip.includes(k.key)).map((k) => k.label);
  const eti = GLIM_ETIOLOGI.filter((k) => a.glimEtiologi.includes(k.key)).map((k) => k.label);
  const antropo = [
    a.bb && `BB ${a.bb.toLocaleString("id-ID")} kg`, a.tb && `TB ${a.tb.toLocaleString("id-ID")} cm`,
    a.imt && `IMT ${a.imt.toLocaleString("id-ID")}`, a.lla && `LLA ${a.lla.toLocaleString("id-ID")} cm`,
    a.bbBiasa && `BB biasa ${a.bbBiasa.toLocaleString("id-ID")} kg`,
  ].filter(Boolean).join(" · ");
  const kebutuhan = [
    a.kebutuhanEnergi && `${fmtAngka(a.kebutuhanEnergi)} kkal`, a.kebutuhanProtein && `protein ${a.kebutuhanProtein} g`,
    a.kebutuhanCairan && `cairan ${fmtAngka(a.kebutuhanCairan)} mL`,
  ].filter(Boolean).join(" · ");

  return (
    <Collapsible defaultOpen={terbuka} className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <CollapsibleTrigger className="group flex w-full items-start gap-3 px-4 py-3 text-left outline-none hover:bg-slate-50/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/50">
        <span aria-hidden="true" className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600 ring-1 ring-slate-200">
          <ClipboardList className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-900">{a.diagnosis[0]?.masalah ?? "Asuhan gizi"}</span>
            {a.diagnosis.length > 1 && <span className="text-xs text-slate-500">+{a.diagnosis.length - 1} diagnosis</span>}
            <LencanaGlim a={a} />
          </span>
          <span className="mt-0.5 block text-xs text-slate-500">{fmtWaktu(a.waktu)} · {a.petugas} ({a.petugasProfesi})</span>
        </span>
        <ChevronDown className="mt-1 size-4 shrink-0 text-slate-400 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-3 border-t border-slate-100 px-4 py-3 md:grid-cols-2">
        <Seksi huruf="A" judul="Asesmen">
          {antropo && <Baris label="Antropometri"><span className="tabular-nums">{antropo}</span></Baris>}
          {a.biokimia && <Baris label="Biokimia">{a.biokimia}</Baris>}
          {a.klinis && <Baris label="Fisik / klinis">{a.klinis}</Baris>}
          {a.riwayatGizi && <Baris label="Riwayat gizi">{a.riwayatGizi}</Baris>}
          {a.riwayatPersonal && <Baris label="Riwayat personal">{a.riwayatPersonal}</Baris>}
          {(fen.length > 0 || eti.length > 0) && <Baris label="GLIM">{[...fen, ...eti].join(" · ")}</Baris>}
        </Seksi>
        <Seksi huruf="D" judul="Diagnosis gizi">
          {a.diagnosis.map((d, i) => (
            <div key={i} className="py-1 text-xs text-slate-800">
              {d.kode && <span className="mr-1 rounded bg-slate-100 px-1 text-[11px] text-slate-600 tabular-nums">{d.kode}</span>}
              <span className="font-medium">{d.masalah}</span> berkaitan dengan {d.etiologi}, ditandai dengan {d.tanda}.
            </div>
          ))}
        </Seksi>
        <Seksi huruf="I" judul="Intervensi">
          {kebutuhan && <Baris label="Kebutuhan / hari"><span className="tabular-nums">{kebutuhan}</span></Baris>}
          {a.tujuan && <Baris label="Tujuan">{a.tujuan}</Baris>}
          {a.rencana && <Baris label="Rencana">{a.rencana}</Baris>}
          {(a.edukasi || a.konseling) && <Baris label="Edukasi">{[a.edukasi && "Edukasi gizi", a.konseling && "Konseling gizi"].filter(Boolean).join(" · ")}</Baris>}
        </Seksi>
        <Seksi huruf="M" judul="Monitoring & evaluasi">
          {a.indikatorMonev && <Baris label="Indikator">{a.indikatorMonev}</Baris>}
          {a.evaluasiTanggal && <Baris label="Evaluasi">{FMT_TGL.format(new Date(`${a.evaluasiTanggal}T00:00:00`))}</Baris>}
          {!a.indikatorMonev && !a.evaluasiTanggal && <p className="py-1 text-xs text-slate-500">Tidak diisi.</p>}
        </Seksi>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function AsuhanGiziPane({ asuhan, bisaTulis, onBaru }: { asuhan: AsuhanGiziDTO[]; bisaTulis: boolean; onBaru: () => void }) {
  if (!asuhan.length) {
    return (
      <Empty className="rounded-xl border border-dashed border-slate-300 bg-white py-8">
        <EmptyHeader>
          <EmptyMedia variant="icon"><ClipboardList /></EmptyMedia>
          <EmptyTitle className="text-sm">Belum ada asuhan gizi</EmptyTitle>
          <EmptyDescription className="text-xs">
            Pasien berisiko malnutrisi pada skrining dilanjutkan asesmen gizi lengkap oleh dietisien.
          </EmptyDescription>
        </EmptyHeader>
        {bisaTulis
          ? <EmptyContent><Button size="xs" onClick={onBaru}><Plus />Tulis asuhan gizi</Button></EmptyContent>
          : <EmptyContent><p className="text-[11px] text-slate-500">Diisi oleh dietisien atau dokter.</p></EmptyContent>}
      </Empty>
    );
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500"><span className="tabular-nums">{asuhan.length}</span> catatan · terbaru di atas. Perkembangan ditulis sebagai catatan baru.</p>
        {bisaTulis && <Button size="xs" onClick={onBaru}><Plus />Tulis asuhan gizi</Button>}
      </div>
      {asuhan.map((a, i) => <KartuAsuhan key={a.id} a={a} terbuka={i === 0} />)}
    </div>
  );
}
