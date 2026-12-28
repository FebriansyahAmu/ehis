import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { KelompokBaris } from "@/lib/master/matriks/tampilan";
import type { TampilanMatriks } from "./AlatMatriks";
import { MatriksKosong } from "./KeadaanMatriks";
import { PerRuangan } from "./perRuangan/PerRuangan";
import { useSebutan } from "./sebutan";
import type { UbahMatriks } from "./tabel/BarisMatriks";
import { TabelMatriks } from "./tabel/TabelMatriks";
import type { Matriks, RuanganMatriks } from "./useMatriks";

interface Props {
  matriks: Pick<Matriks, "baris" | "ruangan" | "peta">;
  tampilan: TampilanMatriks;
  kelompok: readonly KelompokBaris[];
  kolom: readonly RuanganMatriks[];
  jumlah: ReadonlyMap<string, number>;
  saringan: string;
  onHapusSaringan: () => void;
  onTampilkanKolom: () => void;
  onUbah?: UbahMatriks;
}

export function HasilMatriks({ matriks, tampilan, kelompok, kolom, jumlah, saringan, onHapusSaringan, onTampilkanKolom, onUbah }: Props) {
  const { baris: satuan, ruangan, katalog } = useSebutan();

  if (matriks.baris.length === 0) {
    return (
      <MatriksKosong judul={`Belum ada ${satuan} aktif`} deskripsi={katalog.isi}>
        <Button asChild variant="outline" size="xs">
          <Link href={katalog.href}>{katalog.label}</Link>
        </Button>
      </MatriksKosong>
    );
  }
  if (matriks.ruangan.length === 0) {
    return (
      <MatriksKosong judul={`Belum ada ${ruangan} aktif`} deskripsi={`Kolom matriks berasal dari ${ruangan} yang aktif.`}>
        <Button asChild variant="outline" size="xs">
          <Link href="/ehis-master/ruangan">Buka unit dan ruangan</Link>
        </Button>
      </MatriksKosong>
    );
  }
  if (kelompok.length === 0) {
    return (
      <MatriksKosong judul={`Tidak ada ${satuan} yang cocok`} deskripsi="Ubah kata pencarian atau kategorinya.">
        <Button type="button" variant="outline" size="xs" onClick={onHapusSaringan}>
          Hapus saringan
        </Button>
      </MatriksKosong>
    );
  }
  if (kolom.length === 0) {
    return (
      <MatriksKosong judul={`Tidak ada ${ruangan} yang tampil`} deskripsi={`Kolomnya disembunyikan, atau saringannya tidak cocok dengan ${ruangan} mana pun.`}>
        <Button type="button" variant="outline" size="xs" onClick={onTampilkanKolom}>
          Tampilkan semua {ruangan}
        </Button>
      </MatriksKosong>
    );
  }
  const isi = { kelompok, ruangan: kolom, peta: matriks.peta, saringan, onUbah };
  return tampilan === "matriks" ? <TabelMatriks {...isi} /> : <PerRuangan {...isi} jumlah={jumlah} />;
}
