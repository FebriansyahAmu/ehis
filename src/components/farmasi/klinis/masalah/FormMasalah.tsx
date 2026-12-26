import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Textarea } from "@/components/ui/textarea";
import { KATEGORI_MASALAH } from "@/lib/farmasi/klinis/katalog";
import { BATAS_KLINIS } from "@/lib/schemas/farmasi/klinis";
import { BagianMedan } from "../BagianMedan";
import type { AlatForm } from "../PaneKlinis";
import { PilihObat } from "../PilihObat";
import { RangkaForm } from "../RangkaForm";
import { useFormKlinis } from "../useFormKlinis";
import { DRAF_MASALAH, MASALAH_KOSONG, susunMasalah } from "./isianMasalah";

const OPSI_KATEGORI = KATEGORI_MASALAH.map((nilai) => ({ nilai, label: nilai }));
const SUDAH_DIMUAT = { galat: null, muat: async () => {} };

export function FormMasalah(alat: AlatForm<"Masalah">) {
  const form = useFormKlinis(alat, { draf: DRAF_MASALAH, kosong: MASALAH_KOSONG, susun: susunMasalah });
  const { uid, isian, ubah, galat } = form;

  return (
    <RangkaForm form={form} judul="Masalah terkait obat baru" simpan="Simpan dan tulis di CPPT">
      <BagianMedan awalan={uid} medan="kategori">
        <PilihanIsian
          judul="Jenis masalah"
          opsi={OPSI_KATEGORI}
          nilai={isian.kategori}
          onUbah={(kategori) => ubah({ kategori })}
          galat={galat.kategori}
          ket={isian.kategori === "Reaksi obat tidak dikehendaki" ? "Catat juga di tab Efek samping obat supaya bisa dilaporkan ke BPOM." : undefined}
          kolom="grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3"
        />
      </BagianMedan>
      <BagianMedan awalan={uid} medan="obat">
        <PilihObat judul="Obat terkait (opsional)" obat={alat.data.obat} nilai={isian.obat} onUbah={(obat) => ubah({ obat })} galat={galat.obat} />
      </BagianMedan>
      <div className="grid gap-4 @2xl:grid-cols-2">
        <BagianMedan awalan={uid} medan="uraian">
          <Medan id={`${uid}-uraian`} label="Masalah dan penyebabnya" galat={galat.uraian}>
            {(atribut) => <Textarea {...atribut} rows={3} maxLength={BATAS_KLINIS.uraian} value={isian.uraian} onChange={(e) => ubah({ uraian: e.target.value })} className="text-xs md:text-xs" />}
          </Medan>
        </BagianMedan>
        <BagianMedan awalan={uid} medan="rekomendasi">
          <Medan id={`${uid}-rekomendasi`} label="Rekomendasi" galat={galat.rekomendasi}>
            {(atribut) => <Textarea {...atribut} rows={3} maxLength={BATAS_KLINIS.uraian} value={isian.rekomendasi} onChange={(e) => ubah({ rekomendasi: e.target.value })} className="text-xs md:text-xs" />}
          </Medan>
        </BagianMedan>
      </div>
      <BagianMedan awalan={uid} medan="dokterId" className="@2xl:w-1/2">
        <Medan id={`${uid}-dokter`} label="Dokter yang diberi tahu" galat={galat.dokterId}>
          {(atribut) => (
            <PilihDokter
              id={atribut.id}
              daftar={{ data: alat.data.dokter, ...SUDAH_DIMUAT }}
              pegawaiId={isian.dokter?.pegawaiId ?? ""}
              nama={isian.dokter?.nama ?? ""}
              salah={!!atribut["aria-invalid"]}
              describedBy={atribut["aria-describedby"]}
              onPilih={({ pegawaiId, nama }) => ubah({ dokter: { pegawaiId, nama } })}
            />
          )}
        </Medan>
      </BagianMedan>
    </RangkaForm>
  );
}
