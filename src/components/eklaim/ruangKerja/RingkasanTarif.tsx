"use client";

// Ringkasan tarif di kolom samping tab koding: tarif RS bruto vs tarif iDRG & INA-CBG (selisih dengan ikon +
// kata, bukan warna saja) + bilah tersegmen tipis 5 kelompok tanpa teks (angka ada di tab Tarif RS).
// Penghalang kirim (invoice Draft / belum terpetakan) ditandai amber. "Lihat rincian" membuka tab Tarif RS.
// Komponen shadcn: Card · Button.

import { useId } from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { HasilGroupingRingkasDTO, KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { rp } from "../shared/klaimLabel";
import { KARTU } from "../shared/klaimUi";
import { hitungTarifRs, persen, selisihTarif } from "./tarifRsData";

function Baris({ label, hasil, tarifRs }: { label: string; hasil: HasilGroupingRingkasDTO | null; tarifRs: number }) {
  const s = hasil?.valid ? selisihTarif(hasil.tarif, tarifRs) : null;
  const Ikon = s?.surplus ? ArrowUpRight : ArrowDownRight;
  return (
    <>
      <dt className="text-muted-foreground">
        {label}
        {hasil && <span className="ml-1 text-foreground/80 tabular-nums">{hasil.kode}</span>}
      </dt>
      <dd className="text-right tabular-nums">
        {s && hasil ? (
          <span className="flex flex-col items-end">
            <span className="font-medium">{rp(hasil.tarif)}</span>
            <span className={cn("flex items-center gap-0.5 text-[10px]", s.surplus ? "text-emerald-800" : "text-rose-800")}>
              <Ikon aria-hidden="true" className="size-3" />
              {s.surplus ? "Surplus" : "Defisit"} {persen(s.porsi)}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">{hasil ? "Tidak valid" : "—"}</span>
        )}
      </dd>
    </>
  );
}

export default function RingkasanTarif({ klaim, onBuka }: { klaim: KlaimDetailDTO; onBuka: () => void }) {
  const id = useId();
  const r = hitungTarifRs(klaim);
  const ada = r.kelompok.filter((g) => g.nilai > 0);
  return (
    <Card className={KARTU}>
      <section aria-labelledby={id} className="flex flex-col gap-2.5 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id={id} className="text-xs font-semibold">
            Tarif
          </h2>
          <Button type="button" variant="ghost" size="xs" onClick={onBuka} className="text-teal-800 hover:bg-teal-50">
            Lihat rincian
          </Button>
        </div>
        {ada.length > 0 && (
          <div
            role="img"
            aria-label={`Komposisi tarif RS: ${ada.map((g) => `${g.label} ${persen(g.porsi)}`).join(", ")}`}
            className="flex h-2 w-full gap-0.5"
          >
            {ada.map((g) => (
              <span key={g.kunci} className="min-w-0.5 basis-0 rounded-full" style={{ flexGrow: g.nilai, backgroundColor: g.warna }} />
            ))}
          </div>
        )}
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-[11px]">
          <dt className="text-muted-foreground">Tarif RS bruto</dt>
          <dd className="text-right font-medium tabular-nums">{rp(r.bruto)}</dd>
          <Baris label="iDRG" hasil={klaim.idrg} tarifRs={r.bruto} />
          <Baris label="INA-CBG" hasil={klaim.inacbg} tarifRs={r.bruto} />
        </dl>
        {r.penghalang.length > 0 && (
          <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-950">
            <AlertTriangle aria-hidden="true" className="mt-px size-3 shrink-0 text-amber-600" />
            {r.penghalang[0]}
          </p>
        )}
      </section>
    </Card>
  );
}
