"use client";

// Tab Asuhan Keperawatan bersama IGD · RI · RJ. Sub-tab mengikuti proses keperawatan:
//   1. Diagnosa & rencana — SDKI (diagnosis) · SLKI (luaran) · SIKI (intervensi) + evaluasi shift
//   2. Implementasi       — pelaksanaan tindakan SIKI (OTEK) + respon pasien / alasan tidak dilakukan
// State asuhan dipegang di sini agar Implementasi membaca rencana yang sama tanpa muat ulang.
// Kedua panel selalu ter-mount (draf form tak hilang saat pindah sub-tab; lencana shift akurat).

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ClipboardCheck, HeartHandshake, ListTodo } from "lucide-react";
import type { AsuhanKeperawatanEntry } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { SdkiCatalogItem } from "@/components/shared/medical-records/keperawatanShared";
import { getAsuhanKeperawatan } from "@/lib/api/keperawatan/asuhanKeperawatan";
import { listSdkiTemplate } from "@/lib/api/master/sdkiTemplate";
import AsuhanPane from "./AsuhanPane";
import ImplementasiPane from "./implementasi/ImplementasiPane";
import { UUID_RE, dtoToEntry } from "./keperawatanMap";

type Sub = "rencana" | "implementasi";

interface Props {
  kunjunganId: string;
  initialEntries?: AsuhanKeperawatanEntry[];
  /** Konten tambahan unit di bawah tab (mis. Bundle HAI ICU/HCU di RI). */
  extra?: ReactNode;
}

export default function KeperawatanTab({ kunjunganId, initialEntries, extra }: Props) {
  const { session } = useSession();
  const isPersisted = UUID_RE.test(kunjunganId);
  const [entries, setEntries] = useState<AsuhanKeperawatanEntry[]>(initialEntries ?? []);
  const [catalog, setCatalog] = useState<SdkiCatalogItem[] | undefined>(undefined);
  const [sub, setSub] = useState<Sub>("rencana");
  const [nShift, setNShift] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    if (isPersisted) {
      getAsuhanKeperawatan(kunjunganId, ac.signal)
        .then((rows) => setEntries(rows.map(dtoToEntry)))
        .catch((e) => {
          if (e instanceof DOMException && e.name === "AbortError") return;
          toast.error("Gagal memuat asuhan keperawatan", e instanceof ApiError ? e.message : undefined);
        });
    }
    listSdkiTemplate(ac.signal)
      .then(setCatalog)
      .catch(() => { /* 403/belum login → AsuhanForm memakai katalog cadangan */ });
    return () => ac.abort();
  }, [isPersisted, kunjunganId]);

  function gantiSub(v: string) {
    setSub(v as Sub);
  }
  const onJumlahShift = useCallback((n: number) => setNShift(n), []);

  const nAktif = entries.filter((e) => e.aktif !== false && e.statusLuaran !== "Teratasi").length;
  const SUB: { v: Sub; label: string; Icon: IconComponent; hitung?: number }[] = [
    { v: "rencana", label: "Diagnosa & rencana", Icon: ListTodo, hitung: entries.length },
    { v: "implementasi", label: "Implementasi", Icon: ClipboardCheck, hitung: nShift },
  ];

  return (
    <div data-accent="teal" className="@container flex flex-col gap-3">
      <Tabs value={sub} onValueChange={gantiSub} className="gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-200 bg-white px-4 pt-2 shadow-xs">
          <h2 className="flex items-center gap-1.5 py-1 text-sm font-semibold text-slate-800">
            <HeartHandshake aria-hidden="true" className="size-4 text-teal-600" /> Asuhan keperawatan
            <span className="text-xs font-normal text-slate-400">SDKI · SLKI · SIKI</span>
          </h2>
          <div className="-mb-px w-full overflow-x-auto [scrollbar-width:none] @xl:ml-auto @xl:w-auto">
            <TabsList variant="line" aria-label="Tahap asuhan keperawatan" className="h-9 w-max gap-1">
              {SUB.map(({ v, label, Icon, hitung }) => (
                <TabsTrigger key={v} value={v}
                  className={cn(
                    "flex-none px-2.5 text-xs text-slate-500 hover:text-slate-800 data-[state=active]:text-teal-800",
                    "after:h-0 after:border-b-2 after:border-teal-600 after:bg-transparent",
                  )}>
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                  {hitung ? <span className="text-[10px] text-slate-400 tabular-nums">{hitung}</span> : null}
                  {v === "implementasi" && nAktif > 0 && nShift === 0 && (
                    <span className="size-1.5 rounded-full bg-amber-500" aria-label="belum ada implementasi di shift ini" />
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </div>

        <TabsContent value="rencana" forceMount className="data-[state=inactive]:hidden">
          <AsuhanPane kunjunganId={kunjunganId} isPersisted={isPersisted} entries={entries} setEntries={setEntries}
            catalog={catalog} petugasLogin={session?.namaTampil} />
        </TabsContent>

        <TabsContent value="implementasi" forceMount className="data-[state=inactive]:hidden">
          <ImplementasiPane kunjunganId={kunjunganId} isPersisted={isPersisted} asuhan={entries}
            petugas={session?.namaTampil ?? ""} onBukaRencana={() => gantiSub("rencana")} onJumlahShift={onJumlahShift} />
        </TabsContent>
      </Tabs>

      {extra}
    </div>
  );
}
