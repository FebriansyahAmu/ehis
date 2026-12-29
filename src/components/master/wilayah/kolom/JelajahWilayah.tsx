import type { Ref } from "react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { jalurKode } from "@/lib/master/wilayah/kode";
import { cn } from "@/lib/ui/utils";
import type { KolomWilayah } from "../useJelajahWilayah";
import { KolomTingkat } from "./KolomTingkat";

interface Props {
  refTerdalam: Ref<HTMLElement>;
  kode: string;
  kodeRs: string | null;
  kolom: readonly KolomWilayah[];
  nama: readonly string[];
  onBuka: (kode: string) => void;
  onUlang: () => void;
}

export function JelajahWilayah({ refTerdalam, kode, kodeRs, kolom, nama, onBuka, onUlang }: Props) {
  const jalur = jalurKode(kode);
  const jalurRs = jalurKode(kodeRs ?? "");
  const namaTingkat = ["Indonesia", ...nama];

  return (
    <Card className={cn(KARTU, "@container pas-layar:min-h-0 pas-layar:flex-1")}>
      <div className="flex @2xl:h-128 pas-layar:h-full pas-layar:min-h-0">
        {kolom.map((k, i) => {
          const jarak = kolom.length - 1 - i;
          return (
            <KolomTingkat
              key={k.induk}
              ref={jarak === 0 ? refTerdalam : undefined}
              kolom={k}
              namaInduk={namaTingkat[i]}
              namaKembali={namaTingkat[i - 1]}
              terpilih={jalur[i] ?? ""}
              dibuka={kode}
              jalurRs={jalurRs}
              jarak={jarak}
              onBuka={onBuka}
              onUlang={onUlang}
            />
          );
        })}
      </div>
    </Card>
  );
}
