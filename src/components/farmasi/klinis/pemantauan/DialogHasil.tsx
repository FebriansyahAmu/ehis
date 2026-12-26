import { DialogIsian } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { tulisTarget } from "@/lib/farmasi/klinis/aturan";
import { PENILAIAN_TERAPI, type PenilaianTerapi } from "@/lib/farmasi/klinis/katalog";
import { BATAS_KLINIS, type ParameterPantau } from "@/lib/schemas/farmasi/klinis";
import { BagianMedan } from "../BagianMedan";
import type { AlatKartu } from "../KartuKlinis";
import { MedanWaktu } from "../MedanWaktu";
import { useLanjutan, waktuKini } from "../useLanjutan";
import { LencanaPosisi } from "./LencanaPosisi";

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

export function DialogHasil({ obat, parameter, onLanjut, onTutup }: {
  obat: string;
  parameter: readonly ParameterPantau[];
  onLanjut: AlatKartu["onLanjut"];
  onTutup: () => void;
}) {
  const { uid, isian, ubah, galat, simpan } = useLanjutan(awal, susun, onLanjut);

  return (
    <DialogIsian buka onBuka={(buka) => !buka && onTutup()} judul="Catat hasil pemantauan" deskripsi={obat} simpan="Simpan hasil" onSimpan={simpan}>
      <BagianMedan awalan={uid} medan="nilai" className="space-y-3">
        {parameter.map((p) => (
          <Medan key={p.id} id={`${uid}-${p.id}`} label={p.satuan ? `${p.nama} (${p.satuan})` : p.nama} ket={<span className="flex flex-wrap gap-x-2">Target {tulisTarget(p)}<LencanaPosisi nilai={isian.nilai[p.id] ?? ""} parameter={p} /></span>}>
            {(atribut) => (
              <Input
                {...atribut}
                maxLength={BATAS_KLINIS.nilai}
                value={isian.nilai[p.id] ?? ""}
                onChange={(e) => ubah({ nilai: { ...isian.nilai, [p.id]: e.target.value } })}
                className="h-8 text-xs tabular-nums md:text-xs"
              />
            )}
          </Medan>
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
