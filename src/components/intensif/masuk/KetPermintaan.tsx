import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { KetResusitasi } from "@/components/shared/medical-records/batasTerapi/LencanaResusitasi";
import { DaftarKet, IsiLembar } from "@/components/shared/medical-records/mutasi/IsiLembar";
import { Card } from "@/components/ui/card";
import type { PermintaanIntensifDTO, PermintaanStateDTO } from "@/lib/schemas/intensif/permintaan";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

export function KetPermintaan({ permintaan: p, resusitasi }: { permintaan: PermintaanIntensifDTO; resusitasi: PermintaanStateDTO["resusitasi"] }) {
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
      </section>
    </Card>
  );
}
