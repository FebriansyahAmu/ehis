import { DialogIsian } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Textarea } from "@/components/ui/textarea";
import { KAUSALITAS, KESUDAHAN, type Kausalitas, type Kesudahan } from "@/lib/farmasi/klinis/katalog";
import { BATAS_KLINIS } from "@/lib/schemas/farmasi/klinis";
import { BagianMedan } from "../BagianMedan";
import type { AlatKartu } from "../KartuKlinis";
import { MedanWaktu } from "../MedanWaktu";
import { useLanjutan, waktuKini } from "../useLanjutan";

interface Isian {
  waktu: string;
  kesudahan: Kesudahan | null;
  kausalitas: Kausalitas | null;
  catatan: string;
}

const susun = (isian: Isian) => ({ ...isian, jenis: "Perkembangan" });

export function DialogPerkembangan({ judul, kausalitas, onLanjut, onTutup }: {
  judul: string;
  kausalitas: Kausalitas | null;
  onLanjut: AlatKartu["onLanjut"];
  onTutup: () => void;
}) {
  const awal = (): Isian => ({ waktu: waktuKini(), kesudahan: null, kausalitas, catatan: "" });
  const { uid, isian, ubah, galat, simpan } = useLanjutan(awal, susun, onLanjut);

  return (
    <DialogIsian buka onBuka={(buka) => !buka && onTutup()} judul="Catat perkembangan" deskripsi={judul} simpan="Simpan perkembangan" onSimpan={simpan}>
      <BagianMedan awalan={uid} medan="kesudahan">
        <PilihanIsian judul="Keadaan pasien sekarang" opsi={KESUDAHAN.map((nilai) => ({ nilai, label: nilai }))} nilai={isian.kesudahan} onUbah={(kesudahan) => ubah({ kesudahan })} galat={galat.kesudahan} />
      </BagianMedan>
      <PilihanIsian judul="Kausalitas menurut WHO-UMC (opsional)" opsi={KAUSALITAS} nilai={isian.kausalitas} onUbah={(baru) => ubah({ kausalitas: baru })} kolom="grid-cols-1" />
      <Medan id={`${uid}-catatan`} label="Catatan (opsional)">
        {(atribut) => <Textarea {...atribut} rows={2} maxLength={BATAS_KLINIS.uraian} value={isian.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className="text-xs md:text-xs" />}
      </Medan>
      <MedanWaktu awalan={uid} label="Waktu dinilai" nilai={isian.waktu} onUbah={(waktu) => ubah({ waktu })} galat={galat.waktu} />
    </DialogIsian>
  );
}
