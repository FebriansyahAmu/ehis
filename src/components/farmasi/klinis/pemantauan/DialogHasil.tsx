import { useCallback } from "react";
import { DialogIsian } from "@/components/shared/DialogIsian";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Textarea } from "@/components/ui/textarea";
import { useMuat } from "@/hooks/useMuat";
import { getHasilPemantauan } from "@/lib/api/farmasi/klinis";
import { PENILAIAN_TERAPI, type PenilaianTerapi } from "@/lib/farmasi/klinis/katalog";
import { BATAS_KLINIS, type ParameterPantau } from "@/lib/schemas/farmasi/klinis";
import { BagianMedan } from "../BagianMedan";
import type { AlatKartu } from "../KartuKlinis";
import { MedanWaktu } from "../MedanWaktu";
import { useLanjutan, waktuKini } from "../useLanjutan";
import { MedanNilai } from "./MedanNilai";

interface Isian {
  waktu: string;
  nilai: Readonly<Record<string, string>>;
  penilaian: PenilaianTerapi | null;
  rekomendasi: string;
}

const awal = (): Isian => ({ waktu: waktuKini(), nilai: {}, penilaian: null, rekomendasi: "" });
const susun = ({ nilai, ...isian }: Isian) => ({
  ...isian,
  jenis: "Hasil",
  nilai: Object.entries(nilai).filter(([, isi]) => isi.trim()).map(([parameter, isi]) => ({ parameter, nilai: isi })),
});

export function DialogHasil({ resepId, catatanId, obat, parameter, onLanjut, onTutup }: {
  resepId: string;
  catatanId: string;
  obat: string;
  parameter: readonly ParameterPantau[];
  onLanjut: AlatKartu["onLanjut"];
  onTutup: () => void;
}) {
  const { uid, isian, ubah, galat, simpan } = useLanjutan(awal, susun, onLanjut);
  const ambil = useCallback((signal: AbortSignal) => getHasilPemantauan(resepId, catatanId, signal), [resepId, catatanId]);
  const terakhir = useMuat(ambil);

  return (
    <DialogIsian buka onBuka={(buka) => !buka && onTutup()} judul="Catat hasil pemantauan" deskripsi={obat} simpan="Simpan hasil" onSimpan={simpan}>
      <BagianMedan awalan={uid} medan="nilai" className="space-y-3">
        <GalatMuatan sebutan="Hasil Lab dan tanda vital terakhir" adaData={!!terakhir.data} galat={terakhir.galat} onUlang={() => void terakhir.muat()} />
        {parameter.map((p) => (
          <MedanNilai
            key={p.id}
            id={`${uid}-${p.id}`}
            parameter={p}
            nilai={isian.nilai[p.id] ?? ""}
            terakhir={terakhir.data}
            onUbah={(nilai) => ubah({ nilai: { ...isian.nilai, [p.id]: nilai } })}
          />
        ))}
        {galat.nilai && <p className="text-[11px] text-rose-700">{galat.nilai}</p>}
      </BagianMedan>
      <BagianMedan awalan={uid} medan="penilaian">
        <PilihanIsian judul="Tujuan terapi" opsi={PENILAIAN_TERAPI.map((nilai) => ({ nilai, label: nilai }))} nilai={isian.penilaian} onUbah={(penilaian) => ubah({ penilaian })} galat={galat.penilaian} kolom="grid-cols-1 sm:grid-cols-3" />
      </BagianMedan>
      <Medan id={`${uid}-rekomendasi`} label="Rekomendasi ke dokter (opsional)" ket="Bila diisi, hasil dan rekomendasinya ikut tertulis di CPPT pasien.">
        {(atribut) => <Textarea {...atribut} rows={2} maxLength={BATAS_KLINIS.uraian} value={isian.rekomendasi} onChange={(e) => ubah({ rekomendasi: e.target.value })} className="text-xs md:text-xs" />}
      </Medan>
      <MedanWaktu awalan={uid} label="Waktu diperiksa" nilai={isian.waktu} onUbah={(waktu) => ubah({ waktu })} galat={galat.waktu} />
    </DialogIsian>
  );
}
