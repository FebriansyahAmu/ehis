import { useId, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import type { MarEntryDTO, MarEntryInput, MarObatDTO } from "@/lib/api/mar/mar";
import { galatWaktu, peringatanWaktu, rentangShift, waktuNyata, type Dinas } from "@/lib/mar/jadwalMar";
import { MarStatus } from "@/lib/schemas/mar/mar";
import { cn } from "@/lib/ui/utils";
import { STATUS_MAR, tulisWaktu } from "./marShared";

export interface SasaranCatat {
  obat: MarObatDTO;
  dinas: Dinas;
  jadwal: string | null;
  entri?: MarEntryDTO;
}

export function DialogCatatMar({
  sasaran: { obat, dinas, jadwal, entri }, kini, perawat, onCatat, onTutup,
}: {
  sasaran: SasaranCatat;
  kini: string;
  perawat: string;
  onCatat: (isian: MarEntryInput) => Promise<void>;
  onTutup: () => void;
}) {
  const uid = useId();
  const jamKini = kini.slice(11);
  const [status, setStatus] = useState<MarStatus>(entri?.status ?? "Diberikan");
  const [waktu, setWaktu] = useState(entri?.waktuPemberian ?? (kini <= rentangShift(dinas).akhir ? jamKini : jadwal ?? ""));
  const [verifikator, setVerifikator] = useState(entri?.perawat2 ?? "");
  const [catatan, setCatatan] = useState(entri?.catatan ?? "");
  const [diperiksa, setDiperiksa] = useState(false);

  const diberikan = status === "Diberikan";
  const perluVerifikator = obat.isHAM && diberikan;
  const samaOrang = verifikator.trim().toLowerCase() === perawat.trim().toLowerCase();
  const galatJam = diberikan ? galatWaktu(dinas, waktu, kini) : null;
  const peringatan = waktu && peringatanWaktu(dinas, waktu, obat);
  const galatVerifikator = !perluVerifikator ? null
    : !verifikator.trim() ? "Isi nama verifikator kedua"
    : samaOrang ? "Verifikator kedua harus orang yang berbeda" : null;

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    if (galatJam || galatVerifikator) {
      document.getElementById(galatJam ? `${uid}-jam` : `${uid}-verifikator`)?.focus();
      return null;
    }
    return onCatat({
      ...dinas,
      resepItemId: obat.id,
      jadwal: jadwal ?? (diberikan ? waktu : jamKini),
      status,
      waktuPemberian: diberikan ? waktu : undefined,
      menggantikan: entri?.id,
      perawat2: perluVerifikator ? verifikator.trim() : undefined,
      catatan: catatan.trim() || undefined,
    }).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={obat.namaObat}
      deskripsi={[obat.dosis, obat.rute, obat.signa, jadwal && `Jadwal ${tulisWaktu(waktuNyata(dinas, jadwal))}`].filter(Boolean).join(" · ")}
      simpan="Simpan"
      onSimpan={simpan}
    >
      {obat.isHAM && (
        <p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed font-medium text-rose-900">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          Obat High Alert. Pemberiannya wajib dicek dua perawat.
        </p>
      )}
      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-xs font-medium">Status pemberian</legend>
        <RadioGroup value={status} onValueChange={(v) => setStatus(MarStatus.parse(v))} className="grid-cols-2 gap-1.5">
          {MarStatus.options.map((s) => (
            <Label
              key={s}
              htmlFor={`${uid}-${s}`}
              className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-xs font-medium ring-1 ring-slate-200 ring-inset hover:bg-slate-50 has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-emerald-600"
            >
              <RadioGroupItem id={`${uid}-${s}`} value={s} />
              {STATUS_MAR[s].label}
            </Label>
          ))}
        </RadioGroup>
      </fieldset>
      {diberikan && (
        <Medan
          id={`${uid}-jam`}
          label="Jam pemberian"
          galat={diperiksa ? galatJam : null}
          ket={waktu && (
            <span className={cn("tabular-nums", peringatan && "font-medium text-amber-800")}>
              Tercatat {tulisWaktu(waktuNyata(dinas, waktu))}{peringatan && `, ${peringatan}`}
            </span>
          )}
        >
          {(atribut) => (
            <Input {...atribut} type="time" value={waktu} onChange={(e) => setWaktu(e.target.value)} className="h-8 w-32 text-xs tabular-nums md:text-xs" />
          )}
        </Medan>
      )}
      {perluVerifikator && (
        <Medan id={`${uid}-verifikator`} label="Verifikator kedua" galat={diperiksa ? galatVerifikator : null} ket="Perawat lain yang ikut mengecek obatnya">
          {(atribut) => (
            <Input {...atribut} value={verifikator} autoComplete="off" onChange={(e) => setVerifikator(e.target.value)} className="h-8 text-xs md:text-xs" />
          )}
        </Medan>
      )}
      <Medan id={`${uid}-catatan`} label={diberikan ? "Catatan (opsional)" : "Alasan (opsional)"}>
        {(atribut) => (
          <Textarea {...atribut} rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className="min-h-14 text-xs md:text-xs" />
        )}
      </Medan>
      <p className="text-[11px] text-muted-foreground">Dicatat atas nama {perawat}</p>
    </DialogIsian>
  );
}
