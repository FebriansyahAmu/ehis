import { ArrowRightFromLine, BedDouble, Clock, Inbox, Wind } from "lucide-react";
import { KomposisiBar } from "@/components/shared/bed/KomposisiBar";
import { DeretUbin, type IsiUbin } from "@/components/shared/landing/UbinRingkasan";
import { BAGIAN } from "@/lib/intensif/bagian";
import { hitungPasien, type PenghuniIntensif, type SaringanIntensif } from "@/lib/intensif/ringkasan";
import type { HitunganBed } from "@/lib/ruangan/okupansi";
import { gulirKe } from "@/lib/ui/gulirKe";
import { useSaringanIntensif } from "./useSaringanIntensif";

function ketBed({ active, available, reserved }: HitunganBed): string {
  if (active === 0) return "Belum ada bed aktif";
  const sisa = available > 0 ? `${available} bed tersedia` : "Tidak ada bed tersedia";
  return reserved > 0 ? `${sisa} · ${reserved} dipesan` : sisa;
}

export function RingkasanIntensif({ hitungan, penghuni, menunggu, onBukaPeta }: {
  hitungan: HitunganBed;
  penghuni: readonly PenghuniIntensif[];
  menunggu: number;
  onBukaPeta: () => void;
}) {
  const [saringan, setSaringan] = useSaringanIntensif();
  const jumlah = hitungPasien(penghuni);

  const saring = (pilihan: SaringanIntensif, kosong: string): Pick<IsiUbin, "nilai" | "ket" | "dipilih" | "petunjuk" | "onPilih"> => {
    const dipilih = saringan === pilihan;
    const isi = { nilai: jumlah[pilihan], ket: jumlah[pilihan] > 0 ? "Tampilkan pasiennya" : kosong };
    if (jumlah[pilihan] === 0 && !dipilih) return isi;
    return {
      ...isi,
      dipilih,
      petunjuk: dipilih ? "Tampilkan semua pasien" : "Tampilkan pasiennya",
      onPilih: () => {
        setSaringan(dipilih ? null : pilihan);
        if (!dipilih) gulirKe(BAGIAN.pasien);
      },
    };
  };

  const ubin: IsiUbin[] = [
    {
      label: "Bed terisi",
      ikon: BedDouble,
      nada: "aksen",
      utama: true,
      nilai: <>{hitungan.occupied}<span className="text-sm font-medium text-slate-500"> dari {hitungan.active}</span></>,
      ket: ketBed(hitungan),
      bawah: <KomposisiBar hitungan={hitungan} tebal="h-1.5" />,
      petunjuk: "Buka peta tempat tidur",
      onPilih: onBukaPeta,
    },
    {
      label: "Menunggu masuk",
      ikon: Inbox,
      nada: "amber",
      sorot: menunggu > 0 ? "amber" : null,
      nilai: menunggu,
      ket: menunggu > 0 ? "Perlu diterima" : "Tidak ada pasien baru",
      petunjuk: "Lihat pasien yang menunggu",
      onPilih: menunggu > 0 ? () => gulirKe(BAGIAN.menunggu, { fokus: true }) : undefined,
    },
    {
      label: "Pantauan terlambat",
      ikon: Clock,
      nada: jumlah.terlambat > 0 ? "rose" : "slate",
      sorot: jumlah.terlambat > 0 ? "rose" : null,
      ...saring("terlambat", "Semua tepat waktu"),
    },
    { label: "Memakai ventilator", ikon: Wind, nada: "sky", ...saring("ventilator", "Tidak ada") },
    { label: "Siap keluar", ikon: ArrowRightFromLine, nada: "emerald", ...saring("keluar", "Belum ada") },
  ];
  return <DeretUbin judul="Ringkasan perawatan intensif" ubin={ubin} />;
}
