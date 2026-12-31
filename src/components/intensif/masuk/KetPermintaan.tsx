import type { ReactNode } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { PermintaanIntensifDTO } from "@/lib/schemas/intensif/permintaan";
import type { LembarTransferData } from "@/lib/schemas/mutasi";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

type Baris = readonly [judul: string, isi: ReactNode];

const ukuran = (nama: string, nilai: number | undefined, satuan = ""): string | null => (nilai === undefined ? null : `${nama} ${nilai}${satuan}`);

function gcs({ gcsE, gcsV, gcsM }: LembarTransferData): string | null {
  return gcsE && gcsV && gcsM ? `GCS ${gcsE + gcsV + gcsM}` : null;
}

function barisLembar(l: LembarTransferData): Baris[] {
  const tekanan = l.tdSistolik && l.tdDiastolik ? `TD ${l.tdSistolik}/${l.tdDiastolik}` : null;
  const vital = [tekanan, ukuran("Nadi", l.nadi), ukuran("RR", l.respirasi), ukuran("SpO₂", l.spo2, "%"), ukuran("Suhu", l.suhu, " °C")];
  return [
    ["Keadaan", [l.kondisiUmum, l.kesadaran, gcs(l)].filter(Boolean).join(", ")],
    ["Tanda vital", vital.filter(Boolean).join(", ")],
    ["Alat terpasang", [...l.alatTerpasang, l.alatLain].filter(Boolean).join(", ")],
    ["Obat dan cairan", l.obatCairan],
    ["Perhatian", [...l.risiko, l.perhatian].filter(Boolean).join(", ")],
  ];
}

function DaftarKet({ baris }: { baris: readonly Baris[] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs/relaxed">
      {baris.filter(([, isi]) => isi).map(([judul, isi]) => (
        <div key={judul} className="contents">
          <dt className="text-muted-foreground">{judul}</dt>
          <dd className="wrap-anywhere text-slate-900 tabular-nums">{isi}</dd>
        </div>
      ))}
    </dl>
  );
}

export function KetPermintaan({ permintaan: p }: { permintaan: PermintaanIntensifDTO }) {
  return (
    <Card className={cn(KARTU, "min-w-0 gap-3 p-4")}>
      <section aria-label="Permintaan" className="flex flex-col gap-3">
        <DaftarKet
          baris={[
            ["Asal", p.asal ?? (p.cara === "admisi" ? "Pendaftaran" : "Tidak tercatat")],
            ["Diagnosis", p.diagnosa ?? "Belum ada diagnosis utama"],
            ["Alasan pindah", p.alasan],
            ["Catatan", p.catatan],
            ["Diminta", [waktuSingkat(p.dimintaAt), p.dimintaOleh].filter(Boolean).join(", ")],
          ]}
        />
        {p.lembarTransfer && (
          <div className="rounded-lg bg-sky-50/70 px-3 py-2.5">
            <h3 className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-sky-950">
              Lembar transfer
              <Badge className="bg-white text-sky-900 tabular-nums">{waktuSingkat(p.lembarTransfer.waktuTransfer)}</Badge>
            </h3>
            <DaftarKet baris={barisLembar(p.lembarTransfer)} />
          </div>
        )}
        {p.cara === "pindah" && !p.lembarTransfer && (
          <Catatan nada="amber">Lembar transfer belum diisi petugas pengirim. Minta dilengkapi sebelum pasien dipindahkan.</Catatan>
        )}
      </section>
    </Card>
  );
}
