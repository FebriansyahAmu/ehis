import { CircleCheck, CircleDashed, Stethoscope } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import { useDokterKunjungan } from "@/components/shared/dokter/useDokterKunjungan";
import { TombolBuangIsian } from "@/components/shared/draf/TombolBuangIsian";
import { KakiForm } from "@/components/shared/KakiForm";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { Arah } from "@/lib/intensif/kriteria/kriteria";
import { KEPUTUSAN, kriteriaTerpenuhi, type HitunganButir } from "@/lib/intensif/kriteria/penilaian";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { MAKS_ALASAN, type PenilaianStateDTO } from "@/lib/schemas/intensif/penilaian";
import { cn } from "@/lib/ui/utils";
import type { IsianPenilaian } from "./isianPenilaian";
import { PilihPrioritas } from "./PilihPrioritas";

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

const HASIL: Record<Arah, { ya: string; tidak: string }> = {
  Masuk: { ya: "Memenuhi kriteria masuk", tidak: "Belum memenuhi kriteria masuk" },
  Keluar: { ya: "Memenuhi kriteria keluar", tidak: "Belum memenuhi kriteria keluar" },
};

export function PanelKeputusan({ awalan, kunjunganId, arah, hitungan, isian, tampil, dokterSendiri, galat, pesan, memproses, onUbah, onKosongkan }: Props) {
  return (
    <Card className={cn(KARTU, "min-w-0 gap-4 p-4 @4xl:sticky @4xl:top-0")}>
      <Ringkasan arah={arah} hitungan={hitungan} />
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
      {dokterSendiri ? (
        <p className="flex items-start gap-1.5 text-[11px]/relaxed text-slate-700">
          <Stethoscope aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-slate-500" />
          <span>Disimpan sebagai keputusan <span className="font-medium text-slate-900">{dokterSendiri.nama}</span></span>
        </p>
      ) : (
        <BagianMedan awalan={awalan} medan="dokterPegawaiId">
          <IsianDokter id={`${awalan}-dokter`} kunjunganId={kunjunganId} dokter={isian.dokter} galat={galat.dokterPegawaiId} onPilih={(dokter) => onUbah({ dokter })} />
        </BagianMedan>
      )}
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

function Ringkasan({ arah, hitungan }: { arah: Arah; hitungan: HitunganButir }) {
  const { jumlah, terpenuhi } = hitungan;
  const cukup = kriteriaTerpenuhi(arah, hitungan);
  const Ikon = cukup ? CircleCheck : CircleDashed;
  return (
    <div role="status" className={cn("rounded-lg px-3 py-2.5", cukup ? "bg-emerald-50 text-emerald-950" : "bg-slate-100 text-slate-800")}>
      <p className="flex items-center gap-1.5 text-xs font-semibold">
        <Ikon aria-hidden="true" className={cn("size-3.5 shrink-0", cukup ? "text-emerald-700" : "text-slate-500")} />
        {HASIL[arah][cukup ? "ya" : "tidak"]}
      </p>
      <p className="mt-0.5 text-[11px] tabular-nums">{terpenuhi} dari {jumlah} kriteria ditandai</p>
    </div>
  );
}

function IsianDokter({ id, kunjunganId, dokter, galat, onPilih }: {
  id: string;
  kunjunganId: string;
  dokter: IsianPenilaian["dokter"];
  galat?: string;
  onPilih: (dokter: IsianPenilaian["dokter"]) => void;
}) {
  const daftar = useDokterKunjungan(kunjunganId);
  return (
    <Medan id={id} label="Dokter yang memutuskan" galat={galat} ket="Dokter ini diminta mengonfirmasi dalam 24 jam">
      {(atribut) => (
        <PilihDokter
          id={id}
          daftar={daftar}
          pegawaiId={dokter?.pegawaiId ?? ""}
          nama={dokter?.nama ?? ""}
          onPilih={({ pegawaiId, nama }) => onPilih({ pegawaiId, nama })}
          salah={!!galat}
          describedBy={atribut["aria-describedby"]}
        />
      )}
    </Medan>
  );
}
