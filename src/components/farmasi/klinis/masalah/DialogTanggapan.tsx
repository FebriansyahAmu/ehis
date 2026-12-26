import { DialogIsian } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Textarea } from "@/components/ui/textarea";
import { HASIL_MASALAH, JAWABAN_DOKTER, type HasilMasalah, type JawabanDokter } from "@/lib/farmasi/klinis/katalog";
import { BATAS_KLINIS } from "@/lib/schemas/farmasi/klinis";
import { BagianMedan } from "../BagianMedan";
import type { AlatKartu } from "../KartuKlinis";
import { MedanWaktu } from "../MedanWaktu";
import { useLanjutan, waktuKini } from "../useLanjutan";

interface Isian {
  waktu: string;
  jawaban: JawabanDokter | null;
  hasil: HasilMasalah | null;
  catatan: string;
}

const awal = (): Isian => ({ waktu: waktuKini(), jawaban: null, hasil: null, catatan: "" });
const susun = (isian: Isian) => ({ ...isian, jenis: "Tanggapan" });
const opsi = <T extends string>(daftar: readonly T[]) => daftar.map((nilai) => ({ nilai, label: nilai }));

export function DialogTanggapan({ judul, dokter, onLanjut, onTutup }: { judul: string; dokter: string; onLanjut: AlatKartu["onLanjut"]; onTutup: () => void }) {
  const { uid, isian, ubah, galat, simpan } = useLanjutan(awal, susun, onLanjut);

  return (
    <DialogIsian buka onBuka={(buka) => !buka && onTutup()} judul="Catat tanggapan dokter" deskripsi={`${judul}, diberitahukan kepada ${dokter}.`} simpan="Simpan tanggapan" onSimpan={simpan}>
      <BagianMedan awalan={uid} medan="jawaban">
        <PilihanIsian judul="Rekomendasi" opsi={opsi(JAWABAN_DOKTER)} nilai={isian.jawaban} onUbah={(jawaban) => ubah({ jawaban })} galat={galat.jawaban} kolom="grid-cols-1 sm:grid-cols-3" />
      </BagianMedan>
      <BagianMedan awalan={uid} medan="hasil">
        <PilihanIsian judul="Hasil pada pasien" opsi={opsi(HASIL_MASALAH)} nilai={isian.hasil} onUbah={(hasil) => ubah({ hasil })} galat={galat.hasil} />
      </BagianMedan>
      <BagianMedan awalan={uid} medan="catatan">
        <Medan id={`${uid}-catatan`} label={isian.jawaban && isian.jawaban !== "Diterima" ? "Alasan dokter" : "Catatan (opsional)"} galat={galat.catatan}>
          {(atribut) => <Textarea {...atribut} rows={2} maxLength={BATAS_KLINIS.uraian} value={isian.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className="text-xs md:text-xs" />}
        </Medan>
      </BagianMedan>
      <MedanWaktu awalan={uid} label="Waktu dokter menjawab" nilai={isian.waktu} onUbah={(waktu) => ubah({ waktu })} galat={galat.waktu} />
    </DialogIsian>
  );
}
