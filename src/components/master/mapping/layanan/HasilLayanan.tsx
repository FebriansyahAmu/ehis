import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { KelompokLayanan } from "@/lib/master/layananUnit/tampilan";
import type { TampilanLayanan } from "./AlatLayanan";
import { LayananKosong } from "./KeadaanLayanan";
import type { UbahMatriks } from "./matriks/BarisLayanan";
import { MatriksRuangan } from "./matriks/MatriksRuangan";
import { PerRuangan } from "./perRuangan/PerRuangan";
import type { MatriksLayanan, RuanganLayanan } from "./useMatriksLayanan";

interface Props {
  matriks: MatriksLayanan;
  tampilan: TampilanLayanan;
  kelompok: readonly KelompokLayanan[];
  kolom: readonly RuanganLayanan[];
  jumlah: ReadonlyMap<string, number>;
  saringan: string;
  onHapusSaringan: () => void;
  onTampilkanKolom: () => void;
  onUbah?: UbahMatriks;
}

export function HasilLayanan({ matriks, tampilan, kelompok, kolom, jumlah, saringan, onHapusSaringan, onTampilkanKolom, onUbah }: Props) {
  if (matriks.baris.length === 0) {
    return (
      <LayananKosong judul="Belum ada layanan aktif" deskripsi="Isi katalog tindakan, laboratorium, atau radiologi lebih dulu.">
        <Button asChild variant="outline" size="xs">
          <Link href="/ehis-master/katalog-tindakan">Buka katalog tindakan</Link>
        </Button>
      </LayananKosong>
    );
  }
  if (matriks.ruangan.length === 0) {
    return (
      <LayananKosong judul="Belum ada ruangan aktif" deskripsi="Kolom matriks berasal dari ruangan yang aktif.">
        <Button asChild variant="outline" size="xs">
          <Link href="/ehis-master/ruangan">Buka unit dan ruangan</Link>
        </Button>
      </LayananKosong>
    );
  }
  if (kelompok.length === 0) {
    return (
      <LayananKosong judul="Tidak ada layanan yang cocok" deskripsi="Ubah kata pencarian atau kategorinya.">
        <Button type="button" variant="outline" size="xs" onClick={onHapusSaringan}>
          Hapus saringan
        </Button>
      </LayananKosong>
    );
  }
  if (kolom.length === 0) {
    return (
      <LayananKosong judul="Tidak ada ruangan yang tampil" deskripsi="Kolomnya disembunyikan, atau saringannya tidak cocok dengan ruangan mana pun.">
        <Button type="button" variant="outline" size="xs" onClick={onTampilkanKolom}>
          Tampilkan semua ruangan
        </Button>
      </LayananKosong>
    );
  }
  const isi = { kelompok, ruangan: kolom, peta: matriks.peta, saringan, onUbah };
  return tampilan === "matriks" ? <MatriksRuangan {...isi} /> : <PerRuangan {...isi} jumlah={jumlah} />;
}
