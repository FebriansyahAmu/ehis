import { Medan } from "@/components/shared/Medan";
import { PilihanBanyak } from "@/components/shared/PilihanBanyak";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DERAJAT_ALERGI, KAUSALITAS, KESUDAHAN, KRITERIA_SERIUS, TINDAKAN_OBAT } from "@/lib/farmasi/klinis/katalog";
import { BATAS_KLINIS } from "@/lib/schemas/farmasi/klinis";
import { BagianMedan } from "../BagianMedan";
import { MedanWaktu } from "../MedanWaktu";
import type { AlatForm } from "../PaneKlinis";
import { PilihObat } from "../PilihObat";
import { RangkaForm } from "../RangkaForm";
import { useFormKlinis } from "../useFormKlinis";
import { BUKAN_ALERGI, DRAF_EFEK, EFEK_KOSONG, susunEfek, type PilihanAlergi } from "./isianEfek";
import { SkalaNaranjo } from "./SkalaNaranjo";

const opsi = <T extends string>(daftar: readonly T[]) => daftar.map((nilai) => ({ nilai, label: nilai }));
const OPSI_ALERGI = opsi<PilihanAlergi>([BUKAN_ALERGI, ...DERAJAT_ALERGI]).map((o) => (o.nilai === BUKAN_ALERGI ? o : { ...o, label: `Alergi, ${o.label.toLowerCase()}` }));

export function FormEfekSamping(alat: AlatForm<"EfekSamping">) {
  const form = useFormKlinis(alat, { draf: DRAF_EFEK, kosong: EFEK_KOSONG, susun: susunEfek });
  const { uid, isian, ubah, galat } = form;
  const beralergi = isian.alergi !== null && isian.alergi !== BUKAN_ALERGI;

  return (
    <RangkaForm form={form} judul="Efek samping obat baru" simpan="Simpan catatan">
      {alat.data.halangan.Masalah && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200 ring-inset">
          Rekam medis kunjungan ini tidak bisa ditulis lagi, jadi catatan ini tidak ikut masuk CPPT.
        </p>
      )}
      <BagianMedan awalan={uid} medan="obat" className="space-y-3">
        <PilihObat judul="Obat yang dicurigai" obat={alat.data.obat} nilai={isian.obat} onUbah={(obat) => ubah({ obat })} galat={galat.obat} />
        <Medan id={`${uid}-obat-lain`} label="Obat lain di luar resep (opsional)" ket="Pisahkan dengan koma, misalnya obat dari rumah atau jamu">
          {(atribut) => <Input {...atribut} maxLength={BATAS_KLINIS.nama} value={isian.obatLain} onChange={(e) => ubah({ obatLain: e.target.value })} className="h-8 text-xs md:text-xs" />}
        </Medan>
      </BagianMedan>
      <div className="grid gap-4 @2xl:grid-cols-2">
        <BagianMedan awalan={uid} medan="gejala">
          <Medan id={`${uid}-gejala`} label="Gejala" galat={galat.gejala} ket="Pisahkan dengan koma, misalnya ruam, gatal, sesak">
            {(atribut) => <Input {...atribut} maxLength={500} value={isian.gejala} onChange={(e) => ubah({ gejala: e.target.value })} className="h-8 text-xs md:text-xs" />}
          </Medan>
        </BagianMedan>
        <MedanWaktu awalan={uid} label="Mulai muncul" nilai={isian.waktu} onUbah={(waktu) => ubah({ waktu })} galat={galat.waktu} />
      </div>
      <Medan id={`${uid}-uraian`} label="Kronologi (opsional)">
        {(atribut) => <Textarea {...atribut} rows={3} maxLength={BATAS_KLINIS.uraian} value={isian.uraian} onChange={(e) => ubah({ uraian: e.target.value })} className="text-xs md:text-xs" />}
      </Medan>
      <PilihanBanyak
        judul="Akibat serius"
        opsi={opsi(KRITERIA_SERIUS)}
        nilai={isian.serius}
        onUbah={(serius) => ubah({ serius })}
        ket={isian.serius.length > 0 ? "Efek samping serius. Laporkan ke BPOM segera setelah diketahui." : "Biarkan kosong bila tidak ada, artinya efek samping tidak serius."}
        kolom="grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3"
      />
      <BagianMedan awalan={uid} medan="alergi">
        <PilihanIsian
          judul="Reaksi alergi"
          opsi={OPSI_ALERGI}
          nilai={isian.alergi}
          onUbah={(alergi) => ubah({ alergi })}
          galat={galat.alergi}
          ket={beralergi ? "Obat di atas ditambahkan ke daftar alergi pasien, jadi resep berikutnya memberi peringatan." : undefined}
          kolom="grid-cols-2 @2xl:grid-cols-4"
        />
      </BagianMedan>
      <BagianMedan awalan={uid} medan="tindakan">
        <PilihanIsian judul="Tindakan terhadap obat" opsi={opsi(TINDAKAN_OBAT)} nilai={isian.tindakan} onUbah={(tindakan) => ubah({ tindakan })} galat={galat.tindakan} kolom="grid-cols-2 @2xl:grid-cols-5" />
      </BagianMedan>
      <BagianMedan awalan={uid} medan="kesudahan">
        <PilihanIsian judul="Keadaan pasien sekarang" opsi={opsi(KESUDAHAN)} nilai={isian.kesudahan} onUbah={(kesudahan) => ubah({ kesudahan })} galat={galat.kesudahan} kolom="grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3" />
      </BagianMedan>
      <SkalaNaranjo nilai={isian.naranjo} onUbah={(naranjo) => ubah({ naranjo })} />
      <PilihanIsian
        judul="Kausalitas menurut WHO-UMC (opsional)"
        opsi={KAUSALITAS}
        nilai={isian.kausalitas}
        onUbah={(kausalitas) => ubah({ kausalitas })}
        ket="Bisa diisi belakangan lewat Catat perkembangan."
        kolom="grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3"
      />
    </RangkaForm>
  );
}
