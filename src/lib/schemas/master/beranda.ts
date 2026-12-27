import type { IzinPraktik } from "@/lib/master/beranda/izinPraktik";
import type { JumlahMaster } from "@/lib/master/beranda/jumlah";
import type { ButirKesiapan } from "@/lib/master/beranda/kesiapan";
import type { KomposisiMaster } from "@/lib/master/beranda/komposisi";
import type { PerubahanMaster } from "@/lib/master/beranda/perubahan";

export interface BerandaMasterDTO {
  dihitungAt: string;
  jumlah: JumlahMaster;
  kesiapan: ButirKesiapan[];
  komposisi: KomposisiMaster;
  izinPraktik: IzinPraktik | null;
  perubahan: PerubahanMaster | null;
}
