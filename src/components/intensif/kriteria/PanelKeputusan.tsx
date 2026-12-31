import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { TombolBuangIsian } from "@/components/shared/draf/TombolBuangIsian";
import { KakiForm } from "@/components/shared/KakiForm";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { Arah } from "@/lib/intensif/kriteria/kriteria";
import { KEPUTUSAN, type HitunganButir } from "@/lib/intensif/kriteria/penilaian";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { MAKS_ALASAN, type PenilaianStateDTO } from "@/lib/schemas/intensif/penilaian";
import { cn } from "@/lib/ui/utils";
import { DokterKeputusanKunjungan } from "./DokterKeputusan";
import type { IsianPenilaian } from "./isianPenilaian";
import { PilihPrioritas } from "./PilihPrioritas";
import { RingkasanKriteria } from "./RingkasanKriteria";

interface Props {
  awalan: string;
  kunjunganId: string;
  arah: Arah;
  hitungan: HitunganButir;
  isian: IsianPenilaian;
  tampil: { prioritas: boolean; alasan: boolean };
  dokterSendiri: PenilaianStateDTO["dokterSendiri"];
  galat: GalatIsian;
  pesan: string | null;
  memproses: boolean;
  onUbah: (patch: Partial<IsianPenilaian>) => void;
  onKosongkan?: () => void;
}

export function PanelKeputusan({ awalan, kunjunganId, arah, hitungan, isian, tampil, dokterSendiri, galat, pesan, memproses, onUbah, onKosongkan }: Props) {
  return (
    <Card className={cn(KARTU, "min-w-0 gap-4 p-4 @4xl:sticky @4xl:top-0")}>
      <RingkasanKriteria arah={arah} hitungan={hitungan} />
      <BagianMedan awalan={awalan} medan="memenuhi">
        <PilihanIsian
          judul="Keputusan dokter"
          opsi={(["ya", "tidak"] as const).map((nilai) => ({ nilai, label: KEPUTUSAN[arah][nilai] }))}
          nilai={isian.memenuhi === null ? null : isian.memenuhi ? "ya" : "tidak"}
          onUbah={(nilai) => onUbah({ memenuhi: nilai === "ya" })}
          galat={galat.memenuhi}
          kolom="grid-cols-1"
        />
      </BagianMedan>
      {tampil.prioritas && (
        <BagianMedan awalan={awalan} medan="prioritas">
          <PilihPrioritas nilai={isian.prioritas} onUbah={(prioritas) => onUbah({ prioritas })} galat={galat.prioritas} />
        </BagianMedan>
      )}
      {tampil.alasan && (
        <BagianMedan awalan={awalan} medan="alasan">
          <Medan id={`${awalan}-alasan`} label="Alasan" galat={galat.alasan} ket="Wajib, karena keputusannya berbeda dari hasil kriteria">
            {(atribut) => <Textarea {...atribut} rows={3} maxLength={MAKS_ALASAN} value={isian.alasan} onChange={(e) => onUbah({ alasan: e.target.value })} className="min-h-16 bg-white md:text-xs" />}
          </Medan>
        </BagianMedan>
      )}
      <DokterKeputusanKunjungan
        awalan={awalan}
        kunjunganId={kunjunganId}
        dokterSendiri={dokterSendiri}
        dokter={isian.dokter}
        galat={galat.dokterPegawaiId}
        onPilih={(dokter) => onUbah({ dokter })}
      />
      <KakiForm
        simpan="Simpan penilaian"
        galat={pesan}
        memproses={memproses}
        batal={onKosongkan && <TombolBuangIsian judul="Kosongkan penilaian ini?" isian={["Tanda kriteria dan keputusan"]} labelBuang="Kosongkan" onBuang={onKosongkan} disabled={memproses} className={SENTUH}>Kosongkan</TombolBuangIsian>}
        className="border-t border-slate-100 pt-3"
      />
    </Card>
  );
}
