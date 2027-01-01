import { useId, useState } from "react";
import { UsersRound } from "lucide-react";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { MedanWaktu } from "@/components/farmasi/klinis/MedanWaktu";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { nowInputValue } from "@/components/shared/inputs/DateTimePicker";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { Medan } from "@/components/shared/Medan";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { catatPertemuan } from "@/lib/api/batasTerapi/pertemuan";
import { kirimPasti, pesanKirim } from "@/lib/draf/kirimPasti";
import { MAKS_ISI, MAKS_PESERTA, PertemuanInput, type PertemuanDTO } from "@/lib/schemas/batasTerapi/pertemuan";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { DRAF_PERTEMUAN, PERTEMUAN_KOSONG } from "./isianPertemuan";

const URAIAN = [
  { medan: "informasi", label: "Yang disampaikan ke keluarga", ket: "Kondisi pasien, harapan kesembuhan, dan pilihan yang ada" },
  { medan: "pertanyaan", label: "Pertanyaan dan tanggapan keluarga (opsional)", ket: undefined },
  { medan: "keputusan", label: "Keputusan bersama (opsional)", ket: "Perubahan status resusitasi tetap ditetapkan dokter di atas" },
] as const;

export function DialogPertemuan({ kunjunganId, onTersimpan, onTutup }: {
  kunjunganId: string;
  onTersimpan: (pertemuan: PertemuanDTO) => void;
  onTutup: () => void;
}) {
  const uid = useId();
  const [waktuBuka] = useState(nowInputValue);
  const { isian, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_PERTEMUAN, kunjunganId, PERTEMUAN_KOSONG);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid, pesanKirim);
  const terisi: PertemuanInput = { ...isian, waktu: isian.waktu || waktuBuka };

  function atur(patch: Partial<PertemuanInput>) {
    ubah(patch);
    lupakanGalat(patch);
  }

  function kosongkan() {
    mulaiDari(PERTEMUAN_KOSONG);
    lupakanGalat();
  }

  const simpan = () => kirim(galatIsian(PertemuanInput.safeParse(terisi)), async () => {
    const tersimpan = await kirimPasti(`pertemuan-keluarga:${kunjunganId}`, terisi, (isi, id) => catatPertemuan(kunjunganId, isi, id));
    kosongkan();
    onTersimpan(tersimpan);
  });

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={UsersRound}
      judul="Catat pertemuan keluarga"
      deskripsi="Isian yang belum disimpan tetap ada saat jendela ini ditutup"
      simpan="Simpan pertemuan"
      memproses={memproses}
      galat={pesan}
      belumDisimpan={[]}
      onSimpan={() => void simpan()}
      className="sm:max-w-2xl"
    >
      <div className="flex flex-col gap-4">
        {lanjutan && <LanjutanDraf pada={lanjutan.pada} judulBuang="Kosongkan catatan ini?" isian={[DRAF_PERTEMUAN.nama]} onUlang={kosongkan} />}
        <div className="grid gap-3 @lg:grid-cols-2">
          <MedanWaktu awalan={uid} label="Waktu pertemuan" nilai={terisi.waktu} onUbah={(waktu) => atur({ waktu })} galat={galat.waktu} />
          <BagianMedan awalan={uid} medan="peserta">
            <Medan id={`${uid}-peserta`} label="Yang hadir" galat={galat.peserta} ket="Keluarga dan petugas, beserta hubungannya dengan pasien">
              {(atribut) => (
                <Input {...atribut} autoComplete="off" maxLength={MAKS_PESERTA} value={isian.peserta} onChange={(e) => atur({ peserta: e.target.value })} className="h-8 bg-white md:text-xs" />
              )}
            </Medan>
          </BagianMedan>
        </div>
        {URAIAN.map(({ medan, label, ket }) => (
          <BagianMedan key={medan} awalan={uid} medan={medan}>
            <Medan id={`${uid}-${medan}`} label={label} galat={galat[medan]} ket={ket}>
              {(atribut) => (
                <Textarea {...atribut} rows={2} maxLength={MAKS_ISI} value={isian[medan]} onChange={(e) => atur({ [medan]: e.target.value })} className="min-h-16 bg-white md:text-xs" />
              )}
            </Medan>
          </BagianMedan>
        ))}
        <MedanWaktu
          awalan={uid}
          medan="berikutnya"
          label="Pertemuan berikutnya (opsional)"
          nilai={isian.berikutnya}
          onUbah={(berikutnya) => atur({ berikutnya })}
          galat={galat.berikutnya}
          ket="Tampil sebagai pengingat di halaman ini"
        />
      </div>
    </KerangkaDialog>
  );
}
