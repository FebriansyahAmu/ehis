import { Plus } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BATAS_KLINIS } from "@/lib/schemas/farmasi/klinis";
import { BagianMedan } from "../BagianMedan";
import type { AlatForm } from "../PaneKlinis";
import { RangkaForm } from "../RangkaForm";
import { useFormKlinis } from "../useFormKlinis";
import { BarisParameter } from "./BarisParameter";
import { DRAF_PEMANTAUAN, PARAMETER_KOSONG, PEMANTAUAN_KOSONG, pilihObat, susunPemantauan, ubahBaris } from "./isianPemantauan";

export function FormPemantauan(alat: AlatForm<"Pemantauan">) {
  const form = useFormKlinis(alat, { draf: DRAF_PEMANTAUAN, kosong: PEMANTAUAN_KOSONG, susun: susunPemantauan });
  const { uid, isian, atur, ubah, galat } = form;
  const { obat } = alat.data;
  const { parameter } = isian;

  function pilih(resepItemId: string) {
    const terpilih = obat.find((o) => o.resepItemId === resepItemId);
    if (terpilih) atur((kini) => pilihObat(kini, terpilih));
  }

  return (
    <RangkaForm form={form} judul="Pemantauan terapi baru" simpan="Mulai pemantauan">
      <BagianMedan awalan={uid} medan="obat">
        <PilihanIsian
          judul="Obat yang dipantau"
          opsi={obat.map(({ resepItemId, nama }) => ({ nilai: resepItemId, label: nama }))}
          nilai={isian.obat}
          onUbah={pilih}
          galat={galat.obat}
          ket={obat.length === 0 ? "Belum ada obat di resep kunjungan ini." : undefined}
          kolom="grid-cols-1 @md:grid-cols-2"
        />
      </BagianMedan>
      <BagianMedan awalan={uid} medan="tujuan">
        <Medan id={`${uid}-tujuan`} label="Tujuan terapi" galat={galat.tujuan}>
          {(atribut) => <Input {...atribut} maxLength={BATAS_KLINIS.tujuan} value={isian.tujuan} onChange={(e) => ubah({ tujuan: e.target.value })} className="h-8 text-xs md:text-xs" />}
        </Medan>
      </BagianMedan>
      <div className="space-y-2">
        <p className="text-xs font-medium">Yang dipantau</p>
        <p className="max-w-[65ch] text-[11px] text-slate-600">
          Parameter diisi otomatis untuk obat yang dikenal. Target ditentukan apoteker untuk pasien ini, kosongkan bila tidak berupa angka.
        </p>
        {parameter.map((baris, i) => (
          <BarisParameter
            key={i}
            awalan={uid}
            urut={i}
            baris={baris}
            galat={galat}
            onUbah={(perubahan) => ubah({ parameter: ubahBaris(parameter, i, perubahan) })}
            onHapus={parameter.length > 1 ? () => ubah({ parameter: parameter.filter((_, urut) => urut !== i) }) : undefined}
          />
        ))}
        {parameter.length < BATAS_KLINIS.parameter && (
          <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => ubah({ parameter: [...parameter, PARAMETER_KOSONG] })}>
            <Plus aria-hidden="true" />
            Tambah parameter
          </Button>
        )}
      </div>
    </RangkaForm>
  );
}
