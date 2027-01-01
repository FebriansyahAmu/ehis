import { useId, useState } from "react";
import { Send } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { KonsultasiJawabInput, type KonsultasiJawabanDTO } from "@/lib/schemas/konsultasi/konsultasi";
import { tanggalKalender } from "@/lib/time/localTime";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";
import { isiJawaban, JAWABAN_KOSONG, type IsianJawaban } from "./isianJawaban";

const MEDAN = [
  { medan: "asesmen", label: "Penilaian Anda", rows: 3 },
  { medan: "rekomendasi", label: "Rekomendasi", rows: 5 },
  { medan: "tindakLanjut", label: "Tindak lanjut", rows: 2 },
] as const;

export function HasilJawaban({ jawaban, pukul }: { jawaban: KonsultasiJawabanDTO; pukul?: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-slate-600">Dijawab {jawaban.konsultan}{pukul && `, pukul ${pukul}`}. Jawaban ini juga tertulis di CPPT pasien.</p>
      <dl className="flex flex-col gap-3">
        {MEDAN.map(({ medan, label }) => (
          <div key={medan}>
            <dt className="text-[11px] font-medium text-slate-600">{label}</dt>
            <dd className="mt-0.5 text-xs/relaxed whitespace-pre-line text-slate-900">{jawaban[medan]}</dd>
          </div>
        ))}
        {jawaban.followUp && (
          <div>
            <dt className="text-[11px] font-medium text-slate-600">Dinilai lagi</dt>
            <dd className="mt-0.5 text-xs text-slate-900 tabular-nums">{tanggalKalender(jawaban.followUp)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export function FormJawaban({ onJawab }: { onJawab: (isi: KonsultasiJawabInput) => Promise<void> }) {
  const uid = useId();
  const [isian, setIsian] = useState(JAWABAN_KOSONG);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid);

  function ubah(patch: Partial<IsianJawaban>) {
    setIsian((lama) => ({ ...lama, ...patch }));
    lupakanGalat(patch);
  }

  function simpan() {
    const isi = isiJawaban(isian);
    void kirim(galatIsian(KonsultasiJawabInput.safeParse(isi)), () => onJawab(isi));
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        simpan();
      }}
      className="flex flex-col gap-4"
    >
      {MEDAN.map(({ medan, label, rows }) => (
        <div key={medan} data-medan={kunciMedan(uid, medan)}>
          <Medan id={`${uid}-${medan}`} label={label} galat={galat[medan]}>
            {(atribut) => <Textarea {...atribut} rows={rows} value={isian[medan]} onChange={(e) => ubah({ [medan]: e.target.value })} className="text-xs md:text-xs" />}
          </Medan>
        </div>
      ))}
      <div className="max-w-56">
        <Medan id={`${uid}-followUp`} label="Dinilai lagi pada (opsional)" galat={galat.followUp}>
          {(atribut) => <DatePicker id={atribut.id} value={isian.followUp} onChange={(followUp) => ubah({ followUp })} invalid={!!atribut["aria-invalid"]} ariaDescribedBy={atribut["aria-describedby"]} />}
        </Medan>
      </div>
      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">{pesan}</p>
      <Button type="submit" size="xs" aria-disabled={memproses} className={cn(SENTUH, TOMBOL_UTAMA, "self-end")}>
        {memproses ? <Spinner aria-hidden="true" /> : <Send aria-hidden="true" />}
        {memproses ? "Mengirim…" : "Kirim jawaban"}
      </Button>
    </form>
  );
}
