import { useId } from "react";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import type { DaftarDokter } from "@/components/shared/dokter/useDokterKunjungan";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BATAS_KEMATIAN, JENIS_KEMATIAN } from "@/lib/schemas/disposisi/kematian";
import { periksaKematian, type IsianKematian } from "./isianKematian";

const OPSI_JENIS = JENIS_KEMATIAN.map((nilai) => ({ nilai, label: nilai }));
const MEDAN = "h-8 bg-white text-xs md:text-xs";

interface Props {
  isian: IsianKematian;
  onUbah: (isian: IsianKematian) => void;
  dokter: DaftarDokter;
  tampilGalat: boolean;
}

export function FormKematian({ isian, onUbah, dokter, tampilGalat }: Props) {
  const uid = useId();
  const hasil = periksaKematian(isian);
  const galat = tampilGalat && "galat" in hasil ? hasil.galat : {};
  const ubah = (perubahan: Partial<IsianKematian>) => onUbah({ ...isian, ...perubahan });
  const teks = (medan: keyof IsianKematian & string, label: string, maks: number, ket?: string) => (
    <Medan id={`${uid}-${medan}`} label={label} galat={galat[medan]} ket={ket}>
      {(atribut) => (
        <Input {...atribut} autoComplete="off" maxLength={maks} value={isian[medan] as string} onChange={(e) => ubah({ [medan]: e.target.value })} className={MEDAN} />
      )}
    </Medan>
  );

  return (
    <section aria-labelledby={`${uid}-judul`} data-accent="emerald" className="@container space-y-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
      <h3 id={`${uid}-judul`} className="text-sm font-semibold text-slate-900">Data kematian</h3>
      <Medan id={`${uid}-sebabLangsung`} label="Penyebab langsung" galat={galat.sebabLangsung} ket="Penyakit atau cedera yang langsung menyebabkan kematian">
        {(atribut) => (
          <Textarea {...atribut} rows={2} maxLength={BATAS_KEMATIAN.sebab} value={isian.sebabLangsung} onChange={(e) => ubah({ sebabLangsung: e.target.value })} className="min-h-14 bg-white text-xs" />
        )}
      </Medan>
      <div className="grid gap-3 @md:grid-cols-2">
        {teks("sebabDasar", "Penyebab yang mendasari (opsional)", BATAS_KEMATIAN.sebab)}
        {teks("kondisiLain", "Kondisi lain yang ikut berperan (opsional)", BATAS_KEMATIAN.sebab)}
        {teks("selang", "Lama sejak awal sakit (opsional)", BATAS_KEMATIAN.pendek, "Misalnya 3 jam atau 2 hari")}
        {teks("noSurat", "No. surat keterangan meninggal (opsional)", BATAS_KEMATIAN.noSurat, "Dipakai saat tanggal pulang dikirim ke SEP")}
      </div>
      <PilihanIsian judul="Jenis kematian" opsi={OPSI_JENIS} nilai={isian.jenis} onUbah={(jenis) => ubah({ jenis })} galat={galat.jenis} kolom="@md:grid-cols-3" />
      <Medan id={`${uid}-pemeriksa`} label="Dokter yang menyatakan meninggal" galat={galat.pemeriksaId}>
        {(atribut) => (
          <PilihDokter
            id={atribut.id}
            daftar={dokter}
            pegawaiId={isian.pemeriksaId}
            nama={isian.pemeriksaNama}
            onPilih={(d) => ubah({ pemeriksaId: d.pegawaiId, pemeriksaNama: d.nama })}
            salah={atribut["aria-invalid"]}
            describedBy={atribut["aria-describedby"]}
          />
        )}
      </Medan>
      <fieldset className="grid gap-3 @md:grid-cols-3">
        <legend className="mb-2 text-xs font-semibold text-slate-900">Penerima jenazah</legend>
        {teks("penerimaNama", "Nama", BATAS_KEMATIAN.pendek)}
        {teks("penerimaHubungan", "Hubungan dengan pasien", BATAS_KEMATIAN.pendek)}
        {teks("penerimaTelepon", "Nomor telepon (opsional)", BATAS_KEMATIAN.telepon)}
      </fieldset>
    </section>
  );
}
