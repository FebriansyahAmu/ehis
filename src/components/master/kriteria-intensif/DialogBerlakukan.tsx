import { useId, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { Medan } from "@/components/shared/Medan";
import { Input } from "@/components/ui/input";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { bedaVersi } from "@/lib/intensif/kriteria/kriteria";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { BerlakukanInput, PANJANG_KRITERIA, type KriteriaIntensifDTO } from "@/lib/schemas/master/kriteriaIntensif";
import { localYmd } from "@/lib/time/localTime";
import type { Pengesahan } from "./useKriteriaIntensif";

const KOSONG: Pengesahan = { nomorSk: "", tanggalSk: "", penyusun: "" };

interface Props {
  draf: KriteriaIntensifDTO;
  berlaku: KriteriaIntensifDTO | null;
  onBerlakukan: (isi: Pengesahan) => Promise<void>;
  onTutup: () => void;
}

export function DialogBerlakukan({ draf, berlaku, onBerlakukan, onTutup }: Props) {
  const uid = useId();
  const [isi, setIsi] = useState(KOSONG);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid);
  const beda = berlaku ? bedaVersi(berlaku, draf) : null;
  const terisi = Object.values(isi).some(Boolean);

  function ubah(patch: Partial<Pengesahan>) {
    setIsi((lama) => ({ ...lama, ...patch }));
    lupakanGalat(patch);
  }

  const simpan = () => kirim(galatIsian(BerlakukanInput.safeParse({ ...isi, expectedVersion: draf.version })), async () => {
    await onBerlakukan(isi);
    onTutup();
  });

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={BadgeCheck}
      judul={`Berlakukan kriteria ${LABEL_KELAS[draf.jenis]}`}
      deskripsi={`${draf.masuk.length} kriteria masuk dan ${draf.keluar.length} kriteria keluar`}
      simpan="Berlakukan"
      memproses={memproses}
      galat={pesan}
      belumDisimpan={terisi ? ["Data pengesahan"] : []}
      onSimpan={() => void simpan()}
      className="sm:max-w-md"
    >
      <div className="flex flex-col gap-4">
        <Catatan>
          {beda
            ? `${beda.ditambah} kriteria ditambah, ${beda.diubah} diubah, dan ${beda.dihapus} dihapus dari versi ${berlaku?.pengesahan?.versi}. Versi itu tetap tersimpan di Versi lama.`
            : "Sesudah berlaku, isinya tidak bisa diubah. Perubahan berikutnya dibuat sebagai draf baru."}
        </Catatan>
        <BagianMedan awalan={uid} medan="nomorSk">
          <Medan id={`${uid}-sk`} label="Nomor SK direktur" galat={galat.nomorSk}>
            {(atribut) => <Input {...atribut} autoComplete="off" maxLength={PANJANG_KRITERIA.sk} value={isi.nomorSk} onChange={(e) => ubah({ nomorSk: e.target.value })} className="h-8 bg-white md:text-xs" />}
          </Medan>
        </BagianMedan>
        <BagianMedan awalan={uid} medan="tanggalSk">
          <Medan id={`${uid}-tanggal`} label="Tanggal SK" galat={galat.tanggalSk}>
            {(atribut) => (
              <PilihTanggal
                id={`${uid}-tanggal`}
                value={isi.tanggalSk}
                onChange={(tanggalSk) => ubah({ tanggalSk })}
                hariIni={localYmd(new Date())}
                invalid={!!galat.tanggalSk}
                describedBy={atribut["aria-describedby"]}
                className="w-full bg-white"
              />
            )}
          </Medan>
        </BagianMedan>
        <BagianMedan awalan={uid} medan="penyusun">
          <Medan id={`${uid}-penyusun`} label="Penyusun" galat={galat.penyusun} ket="Tim atau dokter yang memeriksa daftar ini">
            {(atribut) => <Input {...atribut} autoComplete="off" maxLength={PANJANG_KRITERIA.penyusun} value={isi.penyusun} onChange={(e) => ubah({ penyusun: e.target.value })} className="h-8 bg-white md:text-xs" />}
          </Medan>
        </BagianMedan>
      </div>
    </KerangkaDialog>
  );
}
