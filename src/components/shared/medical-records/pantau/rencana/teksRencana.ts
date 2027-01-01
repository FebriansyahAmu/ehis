import { tulisJeda, type AsalJeda } from "@/lib/intensif/rencana/jeda";
import { SIFAT_SASARAN, tulisSasaran, UKURAN_SASARAN, type RentangSasaran } from "@/lib/intensif/rencana/sasaran";
import type { KeadaanRencanaDTO, RencanaPantauDTO } from "@/lib/schemas/intensif/rencanaPantau";

export const asalOksigen = ({ maks }: RentangSasaran): string =>
  maks === null ? "dari instruksi oksigen, oksigennya tidak sedang diberikan" : "dari instruksi oksigen";

export const jedaDokter = ({ berlaku, jedaRuanganMenit }: KeadaanRencanaDTO): number => berlaku?.jedaMenit ?? jedaRuanganMenit;

export function tulisAsalJeda(asal: AsalJeda, rencana: KeadaanRencanaDTO): string {
  const { berlaku } = rencana;
  if (asal === "Ruangan" || !berlaku) return "Bawaan ruangan";
  if (asal === "Dokter") return `Ditetapkan ${berlaku.dokter}`;
  return `Dipercepat ${berlaku.petugas} dari ${tulisJeda(jedaDokter(rencana))}. ${berlaku.alasan}`;
}

const PELAKU: Record<RencanaPantauDTO["aksi"], string> = { Tetapkan: "Ditetapkan", Percepat: "Dipercepat", Kembalikan: "Jeda dikembalikan" };

export const tulisPelaku = ({ aksi, petugas }: RencanaPantauDTO): string => `${PELAKU[aksi]} ${petugas}`;

export function ringkasRencana({ jedaMenit, jedaPerawatMenit, sasaran }: RencanaPantauDTO): string {
  const jeda = jedaPerawatMenit ?? jedaMenit;
  const isi = UKURAN_SASARAN.flatMap((ukuran) => {
    const rentang = sasaran[ukuran];
    return rentang ? [`${SIFAT_SASARAN[ukuran].nama} ${tulisSasaran(ukuran, rentang)}`] : [];
  });
  return [jeda === null ? "Jeda bawaan ruangan" : `Tiap ${tulisJeda(jeda)}`, ...isi].join(", ");
}
