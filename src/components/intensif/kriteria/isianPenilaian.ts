import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf, type JenisDraf } from "@/lib/draf/simpananDraf";
import { ARAH, type Arah } from "@/lib/intensif/kriteria/kriteria";
import { periksaKeputusan, type Butir, type HitunganButir, type Keputusan } from "@/lib/intensif/kriteria/penilaian";
import { sejakMasuk } from "@/lib/intensif/masuk";
import { lewatKonfirmasi, menungguDokter } from "@/lib/resep/instruksi";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import type { ButirDinilai, PenilaianIntensifDTO, PenilaianStateDTO } from "@/lib/schemas/intensif/penilaian";

export interface IsianPenilaian extends Keputusan {
  tanda: Readonly<Record<string, boolean>>;
  dokter: { pegawaiId: string; nama: string } | null;
}

export const ISIAN_KOSONG: IsianPenilaian = { tanda: {}, memenuhi: null, prioritas: null, alasan: "", dokter: null };

const draf = (arah: Arah) => jenisDraf<IsianBerdasar<IsianPenilaian>>(`kriteria-${arah.toLowerCase()}`, `Penilaian kriteria ${arah.toLowerCase()}`);

export const DRAF_PENILAIAN: Record<Arah, JenisDraf<IsianBerdasar<IsianPenilaian>>> = { Masuk: draf("Masuk"), Keluar: draf("Keluar") };

const diusulkan = ({ usulan }: Butir): boolean => usulan === "terpenuhi";

export const butirIsian = (butir: readonly Butir[], tanda: IsianPenilaian["tanda"]): ButirDinilai[] =>
  butir.map((b) => ({ ...b, terpenuhi: tanda[b.id] ?? diusulkan(b) }));

export function tandai(tanda: IsianPenilaian["tanda"], butir: ButirDinilai, terpenuhi: boolean): IsianPenilaian["tanda"] {
  const baru = { ...tanda, [butir.id]: terpenuhi };
  if (terpenuhi === diusulkan(butir)) delete baru[butir.id];
  return baru;
}

export const hitungButir = (butir: readonly ButirDinilai[]): HitunganButir => ({
  jumlah: butir.length,
  terpenuhi: butir.filter((b) => b.terpenuhi).length,
});

export function periksaPenilaian(arah: Arah, butir: readonly ButirDinilai[], isian: IsianPenilaian, perluDokter: boolean): GalatIsian {
  return {
    ...periksaKeputusan(arah, hitungButir(butir), isian),
    ...(perluDokter && !isian.dokter && { dokterPegawaiId: "Pilih dokter yang memutuskan" }),
  };
}

export const bedaDariData = ({ usulan, terpenuhi }: ButirDinilai): boolean =>
  (usulan === "terpenuhi" && !terpenuhi) || (usulan === "tidak" && terpenuhi);

const persetujuan = ({ dokterPegawaiId, dinilaiAt, disetujuiAt }: PenilaianIntensifDTO) => ({ dokterPegawaiId, pada: dinilaiAt, dikonfirmasi: disetujuiAt });

export const lewatWaktu = (penilaian: PenilaianIntensifDTO, kini: number): boolean => lewatKonfirmasi(persetujuan(penilaian), kini);

export const menungguSaya = (penilaian: PenilaianIntensifDTO, pegawaiId: string | null | undefined): boolean => menungguDokter(persetujuan(penilaian), pegawaiId);

export const selamaDiSini = (riwayat: readonly PenilaianIntensifDTO[], tempat: PenilaianStateDTO["tempat"]): PenilaianIntensifDTO[] =>
  tempat
    ? riwayat.filter(({ jenis, dinilaiAt, jawaban, mutasiId }) => jenis === tempat.jenis && sejakMasuk(
      { pada: new Date(tempat.masukAt), mutasiId: tempat.mutasiId }, { pada: new Date(dinilaiAt), jawaban, mutasiId },
    ))
    : [];

export const berkriteria = ({ memenuhi }: Pick<PenilaianIntensifDTO, "memenuhi">): boolean => memenuhi !== null;

export function arahAwal(kunjunganId: string, riwayat: readonly PenilaianIntensifDTO[]): Arah {
  const berdraf = ARAH.find((arah) => DRAF_PENILAIAN[arah].baca(kunjunganId));
  return berdraf ?? (riwayat.find((p) => p.arah === "Masuk" && berkriteria(p))?.memenuhi ? "Keluar" : "Masuk");
}
