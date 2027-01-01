import { ExternalLink } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { KetResusitasi } from "@/components/shared/medical-records/batasTerapi/LencanaResusitasi";
import { DaftarKet, IsiLembar } from "@/components/shared/medical-records/mutasi/IsiLembar";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { alamatRekam } from "@/lib/kunjungan/alamatRekam";
import type { PermintaanIntensifDTO, PermintaanStateDTO } from "@/lib/schemas/intensif/permintaan";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

type Props = Pick<PermintaanStateDTO, "resusitasi" | "rekamPengirim"> & { permintaan: PermintaanIntensifDTO };

export function KetPermintaan({ permintaan: p, resusitasi, rekamPengirim }: Props) {
  return (
    <Card className={cn(KARTU, "min-w-0 gap-3 p-4")}>
      <section aria-label="Permintaan" className="flex flex-col gap-3">
        <DaftarKet
          baris={[
            ["Resusitasi", <KetResusitasi key="resusitasi" resusitasi={resusitasi} />],
            ["Asal", p.asal ?? (p.cara === "admisi" ? "Pendaftaran" : "Tidak tercatat")],
            ["Diagnosis", p.diagnosa ?? "Belum ada diagnosis utama"],
            ["Alasan pindah", p.alasan],
            ["Catatan", p.catatan],
            ["Diminta", [waktuSingkat(p.dimintaAt), p.dimintaOleh].filter(Boolean).join(", ")],
          ]}
        />
        {p.lembarTransfer && (
          <div className="rounded-lg bg-sky-50/70 px-3 py-2.5">
            <h3 className="mb-1.5 text-xs font-semibold text-sky-950">Lembar transfer</h3>
            <IsiLembar lembar={p.lembarTransfer} />
          </div>
        )}
        {p.cara === "pindah" && !p.lembarTransfer && (
          <Catatan nada="amber">Lembar transfer belum diisi petugas pengirim. Minta dilengkapi sebelum pasien dipindahkan.</Catatan>
        )}
        {rekamPengirim && (
          <Button asChild variant="outline" size="xs" className={cn(SENTUH, "self-start bg-white")}>
            <a href={alamatRekam(rekamPengirim.area, rekamPengirim.kunjunganId)} target="_blank" rel="noopener">
              Buka rekam medis pengirim <ExternalLink aria-hidden="true" /><span className="sr-only">(di tab baru)</span>
            </a>
          </Button>
        )}
      </section>
    </Card>
  );
}
