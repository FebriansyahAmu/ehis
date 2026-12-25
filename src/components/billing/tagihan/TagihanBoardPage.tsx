"use client";

import { useState } from "react";
import { LayarMemuat } from "@/components/layout/LayarMemuat";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { listBillingKunjungan } from "@/lib/api/billing/projection";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { mapProjectionRow } from "./realRows";
import type { TagihanRow } from "./tagihanBoardLogic";
import TagihanFilterPanel from "./TagihanFilterPanel";
import TagihanHero from "./TagihanHero";
import TagihanKPIStrip from "./TagihanKPIStrip";
import { defaultFilters, todayISO, type TagihanFilterState } from "./tagihanShared";
import TagihanWorkspaceShell from "./TagihanWorkspaceShell";

const KUNCI = "tagihan";
const INGATAN_TAGIHAN = makeIngatan<TagihanRow[]>({ maks: 1 });
const INGATAN_SARINGAN = makeIngatan<TagihanFilterState>({ maks: 1 });
const WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

const saringanAwal = (): TagihanFilterState => ({
  ...defaultFilters(),
  periodePreset: "custom",
  periodeFrom: "2000-01-01",
  periodeTo: todayISO(),
});

const ambilTagihan = async (signal: AbortSignal) => (await listBillingKunjungan(signal)).map(mapProjectionRow);

export default function TagihanBoardPage() {
  const { data: baris, galat, muat } = useMuatIngat(INGATAN_TAGIHAN, KUNCI, ambilTagihan);
  const [awal] = useState(saringanAwal);
  const [saringan, setSaringan] = useNilaiIngat(INGATAN_SARINGAN, KUNCI, awal);
  const [waktu] = useState(() => WAKTU.format(new Date()));
  const reset = () => setSaringan(saringanAwal());

  if (!baris && !galat) return <LayarMemuat />;

  return (
    <div data-accent="amber" className="flex h-full min-h-0 flex-col bg-slate-50/60">
      <TagihanHero timestamp={waktu} />
      {galat && (
        <GalatSederhana
          judul={baris ? "Daftar tagihan belum terbaru" : "Daftar tagihan belum bisa dimuat"}
          pesan={galat}
          onUlang={() => void muat()}
          className="mx-6 mt-4"
        />
      )}
      {baris && (
        <>
          <TagihanKPIStrip rows={baris} />
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 px-6 pt-4 pb-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <div className="min-h-0 lg:sticky lg:top-0 lg:max-h-[calc(100vh-340px)]">
              <TagihanFilterPanel filters={saringan} onChange={setSaringan} onReset={reset} />
            </div>
            <div className="min-h-0 lg:max-h-[calc(100vh-340px)]">
              <TagihanWorkspaceShell
                rows={baris}
                filters={saringan}
                onQuickTab={(quickTab) => setSaringan({ ...saringan, quickTab })}
                onDensity={(density) => setSaringan({ ...saringan, density })}
                onResetFilters={reset}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
