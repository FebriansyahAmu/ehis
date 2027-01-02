import { useId } from "react";
import { ClipboardPlus, NotebookPen } from "lucide-react";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { addCppt } from "@/lib/api/cppt/cppt";
import { kirimPasti, pesanKirim } from "@/lib/draf/kirimPasti";
import type { DokterTercatat } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { SOAP_AREAS, type CPPTFieldKey } from "../../cpptShared";
import { DRAF_PERKEMBANGAN, kirimanPerkembangan, periksaPerkembangan, PERKEMBANGAN_KOSONG, sisipkan } from "./isianPerkembangan";
import { ringkasanLembar } from "./ringkasanLembar";

interface Props {
  kunjunganId: string;
  dokter: DokterTercatat;
  lembar: LembarPantauDTO;
  onTersimpan: () => void;
  onTutup: () => void;
}

const BARIS: Record<CPPTFieldKey, number> = { subjektif: 2, objektif: 4, asesmen: 3, planning: 3, instruksi: 2 };
const MAKS_ISI = 20_000;

export function DialogPerkembangan({ kunjunganId, dokter, lembar, onTersimpan, onTutup }: Props) {
  const id = useId();
  const { isian, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_PERKEMBANGAN, kunjunganId, PERKEMBANGAN_KOSONG);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id, pesanKirim);

  function atur(kunci: CPPTFieldKey, teks: string) {
    ubah({ [kunci]: teks });
    lupakanGalat();
  }

  function masukkanRingkasan() {
    const ringkasan = ringkasanLembar(lembar, new Date().toISOString());
    if (ringkasan) atur("objektif", sisipkan(isian.objektif, ringkasan));
  }

  function simpan() {
    void kirim(periksaPerkembangan(isian), async () => {
      await kirimPasti(DRAF_PERKEMBANGAN.kunci(kunjunganId), kirimanPerkembangan(isian), (kiriman, idPermintaan) => addCppt(kunjunganId, kiriman, idPermintaan));
      mulaiDari(PERKEMBANGAN_KOSONG);
      toast.success("Perkembangan pasien disimpan", "Catatannya juga tampil di CPPT");
      onTersimpan();
    });
  }

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={NotebookPen}
      judul="Perkembangan pasien"
      deskripsi={`Ditulis atas nama ${dokter.nama} dan tersimpan di CPPT dengan jam saat disimpan.`}
      simpan="Simpan catatan"
      memproses={memproses}
      galat={pesan}
      belumDisimpan={[]}
      onSimpan={simpan}
      className="sm:max-w-2xl"
    >
      <div className="space-y-3">
        {lanjutan && (
          <LanjutanDraf
            {...lanjutan}
            namaData="Catatan ini"
            judulBuang="Mulai dari awal?"
            isian={[DRAF_PERKEMBANGAN.nama]}
            onUlang={() => {
              mulaiDari(PERKEMBANGAN_KOSONG);
              lupakanGalat();
            }}
          />
        )}
        <fieldset disabled={memproses} className="min-w-0 space-y-3.5 rounded-xl bg-white p-4">
          <legend className="sr-only">Isi catatan perkembangan</legend>
          {SOAP_AREAS.map(({ key, label, placeholder }) => (
            <div key={key} className="relative">
              <Medan id={kunciMedan(id, key)} label={label} galat={galat[key]}>
                {(atribut) => (
                  <Textarea {...atribut} rows={BARIS[key]} maxLength={MAKS_ISI} value={isian[key]} placeholder={placeholder} onChange={(e) => atur(key, e.target.value)} className="min-h-0 bg-white text-xs/relaxed md:text-xs/relaxed" />
                )}
              </Medan>
              {key === "objektif" && (
                <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "absolute -top-1.5 right-0 text-emerald-800 hover:text-emerald-900")} onClick={masukkanRingkasan}>
                  <ClipboardPlus aria-hidden="true" />Isi dari lembar
                </Button>
              )}
            </div>
          ))}
        </fieldset>
      </div>
    </KerangkaDialog>
  );
}
