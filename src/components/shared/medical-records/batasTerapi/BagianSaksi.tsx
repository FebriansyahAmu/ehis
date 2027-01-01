import { useCallback } from "react";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { KonfirmasiPetugasKedua } from "@/components/shared/petugas/KonfirmasiPetugasKedua";
import { konfirmasiSaksiBatasTerapi, listSaksiBatasTerapi } from "@/lib/api/batasTerapi/batasTerapi";
import type { TetapkanInput } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { BuktiPetugasDTO } from "@/lib/schemas/petugas/petugasPilihan";

export function BagianSaksi({ awalan, kunjunganId, keputusan, galat, bukti, onBukti }: {
  awalan: string;
  kunjunganId: string;
  keputusan: TetapkanInput;
  galat?: string;
  bukti: BuktiPetugasDTO | null;
  onBukti: (bukti: BuktiPetugasDTO | null) => void;
}) {
  const ambil = useCallback((signal: AbortSignal) => listSaksiBatasTerapi(kunjunganId, signal), [kunjunganId]);
  return (
    <BagianKartu judul="Saksi" ket="Dokter atau perawat lain yang ikut mendengar keputusan ini">
      <BagianMedan awalan={awalan} medan="buktiSaksi">
        <KonfirmasiPetugasKedua
          id={`${awalan}-saksi`}
          label="Nama saksi"
          ket="Diisi paling akhir. Berlaku 10 menit, dan diulang bila isi keputusannya diubah"
          kosong="Belum ada dokter atau perawat lain yang punya akun aktif"
          galat={galat ?? null}
          ambil={ambil}
          konfirmasi={(input) => konfirmasiSaksiBatasTerapi(kunjunganId, { ...input, keputusan })}
          bukti={bukti}
          onBukti={onBukti}
        />
      </BagianMedan>
    </BagianKartu>
  );
}
