import { useId } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { JAWABAN, type Jawaban } from "@/lib/intensif/jawaban";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { MAKS_ALASAN } from "@/lib/schemas/intensif/penilaian";
import type { PermintaanStateDTO } from "@/lib/schemas/intensif/permintaan";
import { cn } from "@/lib/ui/utils";
import { DokterKeputusan } from "../kriteria/DokterKeputusan";
import { PilihPrioritas } from "../kriteria/PilihPrioritas";
import { RingkasanKriteria } from "../kriteria/RingkasanKriteria";
import type { IsianJawaban, turunkanJawaban } from "./isianJawaban";

const KET_JAWABAN: Record<Jawaban, string> = {
  Terima: "Bed dipesan untuk pasien ini. Pasien tercatat masuk sesudah tiba.",
  Tunda: "Permintaan tetap ada di daftar. Pengirim melihat alasannya.",
  Tolak: "Permintaan ditutup dan pesanan bednya dilepas. Pengirim melihat alasannya.",
};

interface Props {
  awalan: string;
  state: PermintaanStateDTO;
  isian: IsianJawaban;
  turunan: ReturnType<typeof turunkanJawaban>;
  galat: GalatIsian;
  onUbah: (patch: Partial<IsianJawaban>) => void;
  onMuatUlang: () => Promise<void>;
}

export function PanelJawaban({ awalan, state, isian, turunan, galat, onUbah, onMuatUlang }: Props) {
  const { permintaan, dokterSendiri, dokter } = state;
  const { jawaban } = isian;
  return (
    <Card className={cn(KARTU, "min-w-0 gap-4 p-4 @3xl:sticky @3xl:top-0")}>
      {turunan.dinilai && <RingkasanKriteria arah="Masuk" hitungan={turunan.dinilai} />}
      <BagianMedan awalan={awalan} medan="jawaban">
        <PilihanIsian
          judul="Jawaban"
          opsi={JAWABAN.map((nilai) => ({ nilai, label: nilai }))}
          nilai={jawaban}
          onUbah={(nilai) => onUbah({ jawaban: nilai })}
          galat={galat.jawaban}
          ket={jawaban ? KET_JAWABAN[jawaban] : undefined}
          kolom="grid-cols-3"
        />
      </BagianMedan>
      {jawaban === "Tolak" && permintaan.cara === "admisi" && (
        <Catatan nada="amber">
          Pendaftaran rawat inapnya dibatalkan dan SPRI-nya kembali ke daftar admisi.
          {permintaan.noSep && ` SEP ${permintaan.noSep} sudah terbit, minta petugas pendaftaran menghapusnya di BPJS.`}
        </Catatan>
      )}
      {turunan.diterima && (
        <BagianMedan awalan={awalan} medan="bedId">
          {turunan.bed.length > 0 ? (
            <PilihanIsian
              judul="Bed"
              opsi={turunan.bed.map((b) => ({ nilai: b.id, label: b.state === "target" ? `${b.nama}, sudah dipesan` : b.nama }))}
              nilai={turunan.bedId}
              onUbah={(bedId) => onUbah({ bedId })}
              galat={galat.bedId}
              kolom="grid-cols-1"
            />
          ) : (
            <Catatan nada="amber">{turunan.darurat ? "Semua bed terisi. Pasien tercatat di ruangan ini tanpa bed." : (galat.bedId ?? "Semua bed terisi. Kosongkan satu bed dulu, atau pilih Tunda.")}</Catatan>
          )}
        </BagianMedan>
      )}
      {turunan.perluPrioritas && (
        <BagianMedan awalan={awalan} medan="prioritas">
          <PilihPrioritas nilai={isian.prioritas} onUbah={(prioritas) => onUbah({ prioritas })} galat={galat.prioritas} />
        </BagianMedan>
      )}
      {turunan.perluAlasan && (
        <BagianMedan awalan={awalan} medan="alasan">
          <Medan id={`${awalan}-alasan`} label="Alasan" galat={galat.alasan} ket={turunan.diterima ? "Wajib, karena belum ada kriteria yang terpenuhi" : "Wajib, dan ditampilkan ke petugas pengirim"}>
            {(atribut) => <Textarea {...atribut} rows={3} maxLength={MAKS_ALASAN} value={isian.alasan} onChange={(e) => onUbah({ alasan: e.target.value })} className="min-h-16 bg-white md:text-xs" />}
          </Medan>
        </BagianMedan>
      )}
      <DokterKeputusan
        awalan={awalan}
        daftar={{ data: dokter, galat: null, muat: onMuatUlang }}
        dokterSendiri={dokterSendiri}
        dokter={isian.dokter}
        galat={galat.dokterPegawaiId}
        onPilih={(dipilih) => onUbah({ dokter: dipilih })}
      />
      {turunan.diterima && <SudahTiba nilai={turunan.sudahTiba} onUbah={(sudahTiba) => onUbah({ sudahTiba })} />}
    </Card>
  );
}

function SudahTiba({ nilai, onUbah }: { nilai: boolean; onUbah: (nilai: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5">
      <Checkbox id={id} checked={nilai} onCheckedChange={(v) => onUbah(v === true)} aria-describedby={`${id}-ket`} className="mt-0.5 bg-white" />
      <div className="min-w-0">
        <Label htmlFor={id} className="text-xs font-medium">Pasien sudah tiba di ruangan</Label>
        <p id={`${id}-ket`} className="mt-0.5 text-[11px]/relaxed text-slate-600">Bila belum, tekan Pasien tiba di papan saat pasien datang.</p>
      </div>
    </div>
  );
}
