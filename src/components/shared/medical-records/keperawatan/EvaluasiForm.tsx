import { useId, useState } from "react";
import { DateTimePicker } from "@/components/shared/inputs";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAturanShift } from "@/hooks/useAturanShift";
import type { StatusLuaran } from "@/lib/data";
import { shiftPada } from "@/lib/shift/jamShift";
import { STATUS_LUARAN_CONFIG } from "@/components/shared/medical-records/keperawatanShared";
import { sekarangLokal } from "./implementasi/implementasiUi";

export interface EvalDraft {
  waktu: string;
  subjektif: string;
  objektif: string;
  statusLuaran: StatusLuaran;
}

const STATUS = (Object.keys(STATUS_LUARAN_CONFIG) as StatusLuaran[]).map((nilai) => ({ nilai, label: STATUS_LUARAN_CONFIG[nilai].label }));

interface Props {
  statusKini: StatusLuaran;
  petugas: string;
  onSimpan: (evaluasi: EvalDraft) => Promise<boolean>;
  onBatal: () => void;
}

export function EvaluasiForm({ statusKini, petugas, onSimpan, onBatal }: Props) {
  const uid = useId();
  const aturan = useAturanShift();
  const [isi, setIsi] = useState<EvalDraft>(() => ({ waktu: sekarangLokal(), subjektif: "", objektif: "", statusLuaran: statusKini }));
  const [diperiksa, setDiperiksa] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const ubah = (perubahan: Partial<EvalDraft>) => setIsi((lama) => ({ ...lama, ...perubahan }));
  const tanpaObjektif = !isi.objektif.trim();
  const jam = isi.waktu.slice(11, 16);

  async function simpan() {
    setDiperiksa(true);
    if (tanpaObjektif || !jam) {
      document.getElementById(tanpaObjektif ? `${uid}-o` : `${uid}-waktu`)?.focus();
      return;
    }
    setMenyimpan(true);
    if (await onSimpan(isi)) return onBatal();
    setMenyimpan(false);
  }

  return (
    <section aria-label="Evaluasi shift" className="mx-3.5 mb-3.5 space-y-3 rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200">
      <Medan
        id={`${uid}-waktu`}
        label="Waktu evaluasi"
        galat={diperiksa && !jam ? "Isi waktu evaluasi" : null}
        ket={jam && `Shift ${shiftPada(aturan, jam)}, dicatat oleh ${petugas || "akun Anda"}`}
      >
        {({ id }) => <DateTimePicker id={id} value={isi.waktu} onChange={(waktu) => ubah({ waktu })} className="w-full" />}
      </Medan>
      <div className="grid gap-3 @md:grid-cols-2">
        <Medan id={`${uid}-s`} label="Subjektif">
          {(atribut) => (
            <Textarea {...atribut} rows={2} maxLength={2000} value={isi.subjektif} onChange={(e) => ubah({ subjektif: e.target.value })} className="min-h-16 bg-white text-xs" />
          )}
        </Medan>
        <Medan id={`${uid}-o`} label="Objektif (wajib)" galat={diperiksa && tanpaObjektif ? "Tulis temuan atau hasil pemeriksaan" : null}>
          {(atribut) => (
            <Textarea {...atribut} rows={2} maxLength={2000} value={isi.objektif} onChange={(e) => ubah({ objektif: e.target.value })} className="min-h-16 bg-white text-xs" />
          )}
        </Medan>
      </div>
      <PilihanIsian judul="Status luaran" opsi={STATUS} nilai={isi.statusLuaran} onUbah={(statusLuaran) => ubah({ statusLuaran })} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={onBatal} disabled={menyimpan}>Batal</Button>
        <Button type="button" size="xs" className={SENTUH} onClick={() => void simpan()} disabled={menyimpan}>
          {menyimpan && <Spinner />}
          Simpan evaluasi
        </Button>
      </div>
    </section>
  );
}
