"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { StrukAntrean } from "@/components/cetakan/strukAntrean/StrukAntrean";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Button } from "@/components/ui/button";
import { useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { cn } from "@/lib/ui/utils";

interface Props {
  nomor: string;
  poli: string;
  rincian: readonly (readonly [label: string, nilai: string])[];
}

export function NomorPoli({ nomor, poli, rincian }: Props) {
  const { lebar } = useAturanApm();
  const { mencetak, cetak } = useCetakStruk();
  useRsProfil();

  return (
    <section
      aria-label="Nomor antrean poliklinik"
      className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200/70 ring-inset"
    >
      <p className="text-4xl leading-none font-semibold tracking-tight whitespace-nowrap text-emerald-800 tabular-nums">{nomor}</p>
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-medium text-slate-900">Nomor antrean {poli}</p>
        <p className="text-xs text-muted-foreground">Sampaikan ke pasien. Nomor ini yang dipanggil di layar poliklinik.</p>
      </div>
      <Button type="button" size="xs" variant="outline" onClick={cetak} className={cn(SENTUH, "bg-white")}>
        <Printer aria-hidden="true" />
        Cetak nomor
      </Button>
      {mencetak && (
        <StrukAntrean
          label="Nomor antrean poliklinik"
          nomor={nomor}
          rincian={rincian}
          tujuan={`Silakan menuju ${poli}`}
          lebar={lebar}
        />
      )}
    </section>
  );
}

function useCetakStruk() {
  const [mencetak, setMencetak] = useState(false);

  useEffect(() => {
    if (!mencetak) return;
    const selesai = () => setMencetak(false);
    window.addEventListener("afterprint", selesai);
    window.print();
    return () => window.removeEventListener("afterprint", selesai);
  }, [mencetak]);

  return { mencetak, cetak: () => setMencetak(true) };
}
