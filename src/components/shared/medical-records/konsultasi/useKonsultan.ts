import { useMemo } from "react";
import type { KelompokDokter } from "@/components/shared/dokter/PilihDokter";
import type { DaftarDokter } from "@/components/shared/dokter/useDokterKunjungan";
import { useMuat } from "@/hooks/useMuat";
import { listKonsultanTersedia } from "@/lib/api/konsultasi/konsultasi";
import { dokterSmf } from "@/lib/konsultasi/penjawab";
import { cariSmf } from "@/lib/konsultasi/smf";

export interface Konsultan {
  daftar: DaftarDokter;
  kelompok: readonly KelompokDokter[];
  jumlahSmf: number | null;
}

export function useKonsultan(smfId: string): Konsultan {
  const { data, galat, muat } = useMuat(listKonsultanTersedia);
  return useMemo(() => {
    const dokter = data?.map((d) => ({ ...d, dpjp: false, diRuangan: false })) ?? null;
    const nama = cariSmf(smfId)?.nama;
    return {
      daftar: { data: dokter, galat, muat },
      kelompok: nama
        ? [{ judul: `SMF ${nama}`, anggota: (d) => dokterSmf(d, smfId) }, { judul: "Dokter lain", anggota: (d) => !dokterSmf(d, smfId) }]
        : [{ judul: "Dokter yang bisa menjawab", anggota: () => true }],
      jumlahSmf: dokter && dokter.filter((d) => dokterSmf(d, smfId)).length,
    };
  }, [data, galat, muat, smfId]);
}
