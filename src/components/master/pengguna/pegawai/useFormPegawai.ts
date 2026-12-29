import { useCallback, useState } from "react";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { pasangPerubahan, samaIsi, type IsianBerdasar, type KelompokMedan } from "@/lib/draf/gabungIsian";
import { PEGAWAI_KOSONG, galatPegawai, type IsianPegawai } from "@/lib/pengguna/isianPegawai";
import { pesanAkun } from "../akun/akunUi";

const BERPASANGAN: KelompokMedan<IsianPegawai> = [["profesi", "spesialistik"]];

export function useFormPegawai(id: string, baru: boolean) {
  const [{ dasar, isian }, setForm] = useState<IsianBerdasar<IsianPegawai>>({ dasar: PEGAWAI_KOSONG, isian: PEGAWAI_KOSONG });
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id, pesanAkun);

  const mulai = useCallback(
    (terbaru: IsianPegawai) => {
      setForm((lama) => ({ dasar: terbaru, isian: pasangPerubahan(lama, terbaru, BERPASANGAN) }));
      lupakanGalat();
    },
    [lupakanGalat],
  );

  function ubah(patch: Partial<IsianPegawai>): void {
    setForm((lama) => ({ ...lama, isian: { ...lama.isian, ...patch } }));
    lupakanGalat(patch);
  }

  return {
    dasar,
    isian,
    berubah: !samaIsi(dasar, isian),
    galat,
    pesan,
    memproses,
    mulai,
    ubah,
    kirim: (simpan: () => Promise<void>, onGagal?: (e: unknown) => void) => kirim(galatPegawai(isian, baru), simpan, onGagal),
  };
}
