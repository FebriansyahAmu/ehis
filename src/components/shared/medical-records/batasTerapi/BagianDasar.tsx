import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { Medan } from "@/components/shared/Medan";
import { PilihanBanyak } from "@/components/shared/PilihanBanyak";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ARTI_DASAR, DASAR, diputuskanPasien, INFORMASI, KODE_INFORMASI } from "@/lib/batas-terapi/dasar";
import { MAKS_PENDEK, MAKS_URAIAN } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { PropsBagian } from "./propsBagian";

const OPSI_DASAR = DASAR.map((nilai) => ({ nilai, ...ARTI_DASAR[nilai] }));
const OPSI_INFORMASI = KODE_INFORMASI.map((nilai) => ({ nilai, label: INFORMASI[nilai] }));

const WALI = [
  { medan: "waliNama", label: "Nama", jenis: "text" },
  { medan: "waliHubungan", label: "Hubungan dengan pasien", jenis: "text" },
  { medan: "waliKontak", label: "Nomor telepon (opsional)", jenis: "tel" },
] as const;

export function BagianDasar({ awalan, isian, galat, onUbah }: PropsBagian) {
  return (
    <BagianKartu judul="Dasar keputusan">
      <div className="flex flex-col gap-4">
        <BagianMedan awalan={awalan} medan="dasar">
          <PilihanIsian
            judul="Siapa yang menghendaki"
            opsi={OPSI_DASAR}
            nilai={isian.dasar}
            onUbah={(dasar) => onUbah({ dasar })}
            galat={galat.dasar}
            kolom="grid-cols-1 @2xl:grid-cols-2"
          />
        </BagianMedan>
        <BagianMedan awalan={awalan} medan="alasan">
          <Medan id={`${awalan}-alasan`} label="Dasar medis" galat={galat.alasan} ket="Penyakit utama, harapan kesembuhan, dan mengapa keputusan ini diambil">
            {(atribut) => (
              <Textarea
                {...atribut}
                rows={3}
                maxLength={MAKS_URAIAN}
                value={isian.alasan}
                onChange={(e) => onUbah({ alasan: e.target.value })}
                className="min-h-20 bg-white md:text-xs"
              />
            )}
          </Medan>
        </BagianMedan>
      </div>
    </BagianKartu>
  );
}

export function BagianPenjelasan({ awalan, isian, galat, onUbah }: PropsBagian) {
  const pasien = diputuskanPasien(isian.dasar);
  return (
    <BagianKartu judul="Penjelasan dan persetujuan" ket={pasien ? "Pasien memutuskan sendiri" : "Keluarga atau wali yang mewakili pasien"}>
      <div className="flex flex-col gap-4">
        {!pasien && (
          <div className="grid gap-3 @xl:grid-cols-3">
            {WALI.map(({ medan, label, jenis }) => (
              <BagianMedan key={medan} awalan={awalan} medan={medan}>
                <Medan id={`${awalan}-${medan}`} label={label} galat={galat[medan]}>
                  {(atribut) => (
                    <Input
                      {...atribut}
                      type={jenis}
                      autoComplete="off"
                      maxLength={MAKS_PENDEK}
                      value={isian[medan]}
                      onChange={(e) => onUbah({ [medan]: e.target.value })}
                      className="h-8 bg-white md:text-xs"
                    />
                  )}
                </Medan>
              </BagianMedan>
            ))}
          </div>
        )}
        <BagianMedan awalan={awalan} medan="informasi">
          <PilihanBanyak
            judul={pasien ? "Sudah dijelaskan ke pasien" : "Sudah dijelaskan ke keluarga"}
            opsi={OPSI_INFORMASI}
            nilai={isian.informasi}
            onUbah={(informasi) => onUbah({ informasi })}
            galat={galat.informasi}
            kolom="grid-cols-1 @2xl:grid-cols-2"
          />
        </BagianMedan>
      </div>
    </BagianKartu>
  );
}
