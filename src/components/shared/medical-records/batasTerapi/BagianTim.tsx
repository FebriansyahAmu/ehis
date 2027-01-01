import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { PilihBanyakDokter } from "@/components/shared/dokter/PilihBanyakDokter";
import { useDokterKunjungan } from "@/components/shared/dokter/useDokterKunjungan";
import { Medan } from "@/components/shared/Medan";
import { perluTim } from "@/lib/batas-terapi/aturan";
import { MAKS_DOKTER, type DokterTercatat } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { PropsBagian } from "./propsBagian";

const idDokter = (...kelompok: readonly (readonly DokterTercatat[])[]): Set<string> => new Set(kelompok.flat().map(({ pegawaiId }) => pegawaiId));

export function BagianTim({ awalan, kunjunganId, pemutus, hariIni, isian, galat, onUbah }: PropsBagian & {
  kunjunganId: string;
  pemutus: DokterTercatat;
  hariIni: string;
}) {
  const daftar = useDokterKunjungan(kunjunganId);
  const wajib = perluTim(isian);
  return (
    <BagianKartu
      judul="Tim dan konsultasi"
      ket={wajib
        ? "Wajib sebelum terapi dibatasi atas permintaan keluarga atau pertimbangan medis"
        : "Boleh menyusul. Lengkapi begitu tim konsultasi sudah memberi pendapat"}
    >
      <div className="grid items-start gap-x-3 gap-y-4 @xl:grid-cols-2">
        <BagianMedan awalan={awalan} medan="tim">
          <PilihBanyakDokter
            id={`${awalan}-tim`}
            label="Dokter lain yang ikut memutuskan"
            galat={galat.tim}
            ket={`Bersama ${pemutus.nama}`}
            daftar={daftar}
            dipilih={isian.tim}
            kecuali={idDokter([pemutus], isian.konsultan)}
            maks={MAKS_DOKTER}
            onUbah={(tim) => onUbah({ tim })}
          />
        </BagianMedan>
        <BagianMedan awalan={awalan} medan="konsultan">
          <PilihBanyakDokter
            id={`${awalan}-konsultan`}
            label="Tim konsultasi"
            galat={galat.konsultan}
            ket="Dokter yang ditunjuk Komite Medik atau Komite Etik, di luar tim yang merawat"
            daftar={daftar}
            dipilih={isian.konsultan}
            kecuali={idDokter([pemutus], isian.tim)}
            maks={MAKS_DOKTER}
            onUbah={(konsultan) => onUbah({ konsultan })}
          />
        </BagianMedan>
        <BagianMedan awalan={awalan} medan="konsultasiPada">
          <Medan id={`${awalan}-konsultasi`} label="Tanggal konsultasi" galat={galat.konsultasiPada}>
            {(atribut) => (
              <PilihTanggal
                id={`${awalan}-konsultasi`}
                value={isian.konsultasiPada}
                onChange={(konsultasiPada) => onUbah({ konsultasiPada })}
                max={hariIni}
                hariIni={hariIni}
                invalid={!!galat.konsultasiPada}
                describedBy={atribut["aria-describedby"]}
                className="w-full bg-white"
              />
            )}
          </Medan>
        </BagianMedan>
      </div>
    </BagianKartu>
  );
}
