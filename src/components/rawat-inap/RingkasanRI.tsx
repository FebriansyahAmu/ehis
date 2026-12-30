import { Activity, BedDouble, Inbox, LogOut, Users } from "lucide-react";
import { DeretUbin, type IsiUbin } from "@/components/shared/landing/UbinRingkasan";
import type { HitunganBed } from "@/lib/ruangan/okupansi";
import { cn } from "@/lib/ui/utils";
import { borTone } from "./riLandingShared";

export interface RingkasanAksi {
  bukaPeta: () => void;
  bukaPetaTersedia: () => void;
  saringCensus: (status: "Aktif" | "Pulang Hari Ini") => void;
  lihatOrder: () => void;
}

export function RingkasanRI({ siap, beds, dirawat, masukHariIni, order, pulangHariIni, aksi }: {
  siap: boolean;
  beds: HitunganBed | null;
  dirawat: number;
  masukHariIni: number;
  order: number;
  pulangHariIni: number;
  aksi: RingkasanAksi;
}) {
  const tone = borTone(beds?.bor ?? 0);
  const ubin: IsiUbin[] = [
    {
      label: "BOR",
      ikon: Activity,
      nada: "aksen",
      utama: true,
      nilai: beds ? <span className={tone.text}>{beds.bor}<span className="text-sm font-medium text-slate-500">%</span></span> : "—",
      ket: beds ? `${tone.label} · ${beds.occupied}/${beds.active} bed aktif terisi` : "Belum dimuat",
      bawah: beds && (
        <span className="block h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <span className={cn("block h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none", tone.bar)} style={{ width: `${beds.bor}%` }} />
        </span>
      ),
      petunjuk: "Buka peta tempat tidur",
      onPilih: aksi.bukaPeta,
    },
    {
      label: "Pasien dirawat",
      ikon: Users,
      nada: "sky",
      nilai: dirawat,
      ket: masukHariIni > 0 ? `${masukHariIni} masuk hari ini` : "Belum ada admisi hari ini",
      petunjuk: "Tampilkan pasien yang sedang dirawat",
      onPilih: () => aksi.saringCensus("Aktif"),
    },
    {
      label: "Order menunggu",
      ikon: Inbox,
      nada: "amber",
      sorot: order > 0 ? "amber" : null,
      nilai: order,
      ket: order > 0 ? "Perlu diterima bangsal" : "Tidak ada order baru",
      petunjuk: "Lihat order masuk",
      onPilih: order > 0 ? aksi.lihatOrder : undefined,
    },
    {
      label: "Tempat tidur tersedia",
      ikon: BedDouble,
      nada: "emerald",
      nilai: beds ? beds.available : "—",
      ket: beds ? `dari ${beds.active} aktif${beds.reserved > 0 ? ` · ${beds.reserved} dipesan` : ""}` : "Belum dimuat",
      petunjuk: "Buka peta tempat tidur tersedia",
      onPilih: aksi.bukaPetaTersedia,
    },
    {
      label: "Pulang hari ini",
      ikon: LogOut,
      nada: "slate",
      nilai: pulangHariIni,
      ket: pulangHariIni > 0 ? "Kunjungan diselesaikan hari ini" : "Belum ada yang pulang",
      petunjuk: "Tampilkan pasien pulang hari ini",
      onPilih: () => aksi.saringCensus("Pulang Hari Ini"),
    },
  ];
  return <DeretUbin judul="Ringkasan rawat inap" ubin={ubin} siap={siap} />;
}
