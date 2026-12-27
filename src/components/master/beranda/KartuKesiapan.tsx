import { useId, useState } from "react";
import { ChevronRight, CircleCheck } from "lucide-react";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { KARTU, Meter } from "@/components/bpjs/shared/vclaimUi";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Card } from "@/components/ui/card";
import { belumLengkap, KELOMPOK_KESIAPAN, saringKesiapan, type KelompokKesiapan, type KesiapanTampil, type SaringanKesiapan } from "@/lib/master/beranda/kesiapan";
import { cn } from "@/lib/ui/utils";
import { angka } from "./labelMaster";
import { TAUTAN_BARIS, TautanBila, useBolehBuka } from "./tautanMaster";

const nadaPersen = (persen: number): BadgeTone => (persen >= 80 ? "emerald" : persen > 0 ? "amber" : "rose");

const WARNA_PERSEN: Partial<Record<BadgeTone, string>> = {
  emerald: "text-emerald-800",
  amber: "text-amber-800",
  rose: "text-rose-700",
};

function BarisKesiapan({ butir, boleh }: { butir: KesiapanTampil; boleh: boolean }) {
  const { label, akibat, satuan, href, terisi, total, persen } = butir;
  const nada = nadaPersen(persen);
  return (
    <TautanBila href={href} boleh={boleh} className="flex h-full items-center gap-3 rounded-xl px-2 py-2.5" kelasTautan={TAUTAN_BARIS}>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 text-xs font-semibold">{label}</span>
          <span className={cn("shrink-0 text-xs font-semibold tabular-nums", WARNA_PERSEN[nada])}>{persen}%</span>
        </span>
        <Meter value={terisi} max={total} tone={nada} label={label} className="my-1.5 block" />
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-[11px] text-muted-foreground tabular-nums">
          <span>{belumLengkap(butir) ? akibat : "Sudah lengkap"}</span>
          <span>
            {angka(terisi)} dari {angka(total)} {satuan}
          </span>
        </span>
      </span>
      {boleh && (
        <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      )}
    </TautanBila>
  );
}

export function KartuKesiapan({ kesiapan }: { kesiapan: readonly KesiapanTampil[] }) {
  const id = useId();
  const bolehBuka = useBolehBuka();
  const [saringan, setSaringan] = useState<SaringanKesiapan>("kurang");
  if (kesiapan.length === 0) return null;

  const kelompok = (Object.keys(KELOMPOK_KESIAPAN) as KelompokKesiapan[]).filter((k) => kesiapan.some((b) => b.kelompok === k));
  const n = (s: SaringanKesiapan) => saringKesiapan(kesiapan, s).length;
  const tampil = saringKesiapan(kesiapan, saringan);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Yang perlu dilengkapi" deskripsi="Data yang belum terisi dan akibatnya di pelayanan">
          <Segmen
            label="Saring pemeriksaan"
            value={saringan}
            onChange={setSaringan}
            opsi={[
              { value: "kurang", label: "Belum lengkap", n: n("kurang") },
              ...kelompok.map((k) => ({ value: k, label: KELOMPOK_KESIAPAN[k], n: n(k) })),
              { value: "semua", label: "Semua", n: n("semua") },
            ]}
          />
        </KepalaKartu>
        {tampil.length > 0 ? (
          <ul className="grid grid-cols-1 gap-x-4 gap-y-0.5 px-2 @2xl:grid-cols-2 @6xl:grid-cols-3">
            {tampil.map((butir) => (
              <li key={butir.kunci}>
                <BarisKesiapan butir={butir} boleh={bolehBuka(butir.href)} />
              </li>
            ))}
          </ul>
        ) : (
          <KosongData ikon={CircleCheck} judul="Semua data sudah lengkap" deskripsi="Tidak ada yang perlu diisi saat ini." />
        )}
      </section>
    </Card>
  );
}
