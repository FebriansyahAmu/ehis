import { useId, useState } from "react";
import { TimePicker } from "@/components/shared/inputs/TimePicker";
import { SENTUH, Segmen } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import { BATAS_CAIRAN, IOEntryInput, type IOEntryDTO, type IOKategori, type IOTipe } from "@/lib/schemas/intakeOutput/intakeOutput";
import { shiftPada, type AturanShift } from "@/lib/shift/jamShift";
import { jamLokal, localInputToIso, tanggalUntukJam } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { ARAH, KATEGORI, mL } from "./katalogCairan";

const TANPA_JENIS = "-";
const TAKARAN = [50, 100, 200, 500] as const;
const MEDAN = "h-8 bg-white text-xs md:text-xs";

interface Isian {
  kategori: IOKategori | null;
  jenis: string;
  volume: string;
  jam: string;
  catatan: string;
}

const kosong = (): Isian => ({ kategori: null, jenis: TANPA_JENIS, volume: "", jam: jamLokal(new Date()), catatan: "" });

function periksa({ kategori, volume, jam }: Isian) {
  const n = Number(volume);
  return {
    kategori: kategori ? null : "Pilih kategori cairan",
    volume: !(n > 0) ? "Isi volume dalam mL" : n > BATAS_CAIRAN.volume ? `Paling banyak ${mL(BATAS_CAIRAN.volume)}` : null,
    jam: jam ? null : "Isi jam pencatatan",
  };
}

export function FormCairan({ aturan, onCatat }: { aturan: AturanShift; onCatat: (isi: IOEntryInput) => Promise<IOEntryDTO> }) {
  const uid = useId();
  const [tipe, setTipe] = useState<IOTipe>("intake");
  const [isi, setIsi] = useState(kosong);
  const [diperiksa, setDiperiksa] = useState(false);
  const { memproses, galat: galatSimpan, jalankan } = useAksi();
  const ubah = (perubahan: Partial<Isian>) => setIsi((lama) => ({ ...lama, ...perubahan }));
  const galat = periksa(isi);
  const tampil = diperiksa ? galat : null;
  const jenis = KATEGORI[tipe].find((k) => k.nilai === isi.kategori)?.jenis ?? [];

  async function simpan() {
    setDiperiksa(true);
    const kurang = (Object.keys(galat) as (keyof typeof galat)[]).find((k) => galat[k]);
    if (kurang) {
      document.querySelector<HTMLElement>(`[data-medan="${uid}-${kurang}"] :is(input, button)`)?.focus();
      return;
    }
    await jalankan(async () => {
      const baru = await onCatat(IOEntryInput.parse({
        tipe,
        kategori: isi.kategori,
        subKategori: isi.jenis === TANPA_JENIS ? "" : isi.jenis,
        volume: Number(isi.volume),
        waktu: localInputToIso(`${tanggalUntukJam(isi.jam)}T${isi.jam}`),
        catatan: isi.catatan,
      }));
      setIsi(kosong());
      setDiperiksa(false);
      toast.success(`${ARAH[tipe]} ${mL(baru.volume)} tercatat`, `Pukul ${baru.waktu}, shift ${baru.shift}`);
    });
  }

  return (
    <form
      noValidate
      aria-labelledby={`${uid}-judul`}
      onSubmit={(e) => {
        e.preventDefault();
        void simpan();
      }}
      className="space-y-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${uid}-judul`} className="text-sm font-semibold text-slate-900">Catat cairan</h3>
        <Segmen<IOTipe>
          label="Arah cairan"
          value={tipe}
          onChange={(baru) => {
            setTipe(baru);
            ubah({ kategori: null, jenis: TANPA_JENIS });
          }}
          opsi={[{ value: "intake", label: ARAH.intake }, { value: "output", label: ARAH.output }]}
        />
      </div>
      <div data-medan={`${uid}-kategori`}>
        <PilihanIsian
          judul="Kategori"
          opsi={KATEGORI[tipe]}
          nilai={isi.kategori}
          onUbah={(kategori) => ubah({ kategori, jenis: TANPA_JENIS })}
          galat={tampil?.kategori}
          kolom="grid-cols-2 @2xl:grid-cols-3"
        />
      </div>
      <div className="grid gap-3 @md:grid-cols-2">
        <div data-medan={`${uid}-volume`} className="space-y-1.5">
          <Medan id={`${uid}-volume`} label="Volume (mL)" galat={tampil?.volume}>
            {(atribut) => (
              <Input
                {...atribut}
                inputMode="numeric"
                autoComplete="off"
                value={isi.volume}
                onChange={(e) => ubah({ volume: e.target.value.replace(/\D/g, "").slice(0, 5) })}
                className={`${MEDAN} font-semibold tabular-nums`}
              />
            )}
          </Medan>
          <div role="group" aria-label="Volume yang sering dipakai" className="flex flex-wrap gap-1">
            {TAKARAN.map((n) => (
              <Button key={n} type="button" variant="outline" size="xs" className={`${SENTUH} tabular-nums`} onClick={() => ubah({ volume: String(n) })}>{n}</Button>
            ))}
          </div>
        </div>
        <div data-medan={`${uid}-jam`}>
          <Medan id={`${uid}-jam`} label="Jam" galat={tampil?.jam} ket={isi.jam && `Shift ${shiftPada(aturan, isi.jam)}`}>
            {({ id }) => <TimePicker id={id} value={isi.jam} onChange={(jam) => ubah({ jam })} className="w-full" />}
          </Medan>
        </div>
        {jenis.length > 0 && (
          <Medan id={`${uid}-jenis`} label="Jenis (opsional)">
            {(atribut) => (
              <Select value={isi.jenis} onValueChange={(baru) => ubah({ jenis: baru })}>
                <SelectTrigger {...atribut} size="sm" className="w-full text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={TANPA_JENIS} className="text-xs">Tidak dirinci</SelectItem>
                  {jenis.map((j) => <SelectItem key={j} value={j} className="text-xs">{j}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </Medan>
        )}
        <Medan id={`${uid}-catatan`} label="Catatan (opsional)" className={jenis.length > 0 ? undefined : "@md:col-span-2"}>
          {(atribut) => <Input {...atribut} maxLength={BATAS_CAIRAN.teks} value={isi.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className={MEDAN} />}
        </Medan>
      </div>
      <div className="flex items-center justify-end gap-3">
        <p role="alert" className="text-xs text-rose-700 empty:hidden">{galatSimpan}</p>
        <Button type="submit" size="xs" className={SENTUH} aria-disabled={memproses}>
          {memproses && <Spinner aria-hidden="true" />}
          Simpan
        </Button>
      </div>
    </form>
  );
}
