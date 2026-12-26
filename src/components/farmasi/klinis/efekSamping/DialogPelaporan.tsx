import { DialogIsian } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { JALUR_LAPOR, type JalurLapor } from "@/lib/farmasi/klinis/katalog";
import { BATAS_KLINIS } from "@/lib/schemas/farmasi/klinis";
import { BagianMedan } from "../BagianMedan";
import type { AlatKartu } from "../KartuKlinis";
import { MedanWaktu } from "../MedanWaktu";
import { useLanjutan, waktuKini } from "../useLanjutan";

interface Isian {
  waktu: string;
  jalur: JalurLapor | null;
  nomor: string;
}

const awal = (): Isian => ({ waktu: waktuKini(), jalur: null, nomor: "" });
const susun = (isian: Isian) => ({ ...isian, jenis: "Pelaporan" });

export function DialogPelaporan({ judul, onLanjut, onTutup }: { judul: string; onLanjut: AlatKartu["onLanjut"]; onTutup: () => void }) {
  const { uid, isian, ubah, galat, simpan } = useLanjutan(awal, susun, onLanjut);

  return (
    <DialogIsian
      buka
      onBuka={(buka) => !buka && onTutup()}
      judul="Catat pelaporan ke BPOM"
      deskripsi={`${judul}. EHIS belum mengirim laporan sendiri. Kirim dulu lewat salah satu jalur di bawah, lalu catat di sini.`}
      simpan="Simpan pelaporan"
      onSimpan={simpan}
    >
      <BagianMedan awalan={uid} medan="jalur">
        <PilihanIsian judul="Dilaporkan lewat" opsi={JALUR_LAPOR.map((nilai) => ({ nilai, label: nilai }))} nilai={isian.jalur} onUbah={(jalur) => ubah({ jalur })} galat={galat.jalur} kolom="grid-cols-1 sm:grid-cols-3" />
      </BagianMedan>
      <Medan id={`${uid}-nomor`} label="Nomor laporan (opsional)">
        {(atribut) => <Input {...atribut} maxLength={BATAS_KLINIS.nomor} value={isian.nomor} onChange={(e) => ubah({ nomor: e.target.value })} className="h-8 text-xs tabular-nums md:text-xs" />}
      </Medan>
      <MedanWaktu awalan={uid} label="Waktu dilaporkan" nilai={isian.waktu} onUbah={(waktu) => ubah({ waktu })} galat={galat.waktu} />
    </DialogIsian>
  );
}
