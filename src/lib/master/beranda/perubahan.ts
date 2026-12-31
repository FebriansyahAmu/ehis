interface AturanSumber {
  label: string;
  izin: string;
  href: string;
}

export const SUMBER_PERUBAHAN = {
  unit: { label: "Unit", izin: "master.ruangan", href: "/ehis-master/ruangan" },
  ruangan: { label: "Ruangan", izin: "master.ruangan", href: "/ehis-master/ruangan" },
  dokter: { label: "Profil dokter", izin: "master.dokter", href: "/ehis-master/dokter" },
  jadwalDokter: { label: "Jadwal dokter", izin: "master.dokter", href: "/ehis-master/jadwal-dokter" },
  pegawai: { label: "Data pegawai", izin: "master.pegawai", href: "/ehis-master/pengguna" },
  penugasan: { label: "Penugasan ruangan", izin: "master.penugasan-ruangan", href: "/ehis-master/mapping?sub=sdm" },
  obat: { label: "Katalog obat", izin: "master.katalog", href: "/ehis-master/katalog-obat" },
  bmhp: { label: "Katalog BMHP", izin: "master.katalog", href: "/ehis-master/katalog-bmhp" },
  tindakan: { label: "Katalog tindakan", izin: "master.katalog", href: "/ehis-master/katalog-tindakan" },
  laboratorium: { label: "Katalog laboratorium", izin: "master.katalog", href: "/ehis-master/katalog-lab" },
  radiologi: { label: "Katalog radiologi", izin: "master.katalog", href: "/ehis-master/katalog-radiologi" },
  keperawatan: { label: "Katalog keperawatan", izin: "master.katalog", href: "/ehis-master/katalog-keperawatan" },
  asesmen: { label: "Katalog asesmen", izin: "master.katalog", href: "/ehis-master/asesmen-katalog" },
  skalaRisiko: { label: "Skala risiko", izin: "master.skala", href: "/ehis-master/skala-risiko" },
  skalaPenyakit: { label: "Skala penyakit", izin: "master.skala", href: "/ehis-master/skala-penyakit" },
  kriteriaIntensif: { label: "Kriteria intensif", izin: "master.skala", href: "/ehis-master/kriteria-intensif" },
  triase: { label: "Triase IGD", izin: "master.triase", href: "/ehis-master/triase-igd" },
  enumStatus: { label: "Status enum", izin: "master.konfigurasi", href: "/ehis-master/status-enum" },
  templateAnamnesis: { label: "Template anamnesis", izin: "master.konfigurasi", href: "/ehis-master/template-anamnesis" },
  profilRs: { label: "Profil RS", izin: "master.konfigurasi", href: "/ehis-master/profil-rs" },
  layanan: { label: "Layanan unit", izin: "master.mapping", href: "/ehis-master/mapping?sub=layanan" },
  persediaan: { label: "Ketersediaan farmasi", izin: "master.mapping", href: "/ehis-master/mapping?sub=formularium" },
  tarif: { label: "Tarif", izin: "master.tarif", href: "/ehis-master/mapping?sub=tarif" },
  paket: { label: "Paket layanan", izin: "master.tarif", href: "/ehis-master/tarif" },
} as const satisfies Record<string, AturanSumber>;

export type SumberPerubahan = keyof typeof SUMBER_PERUBAHAN;

export const IZIN_PERUBAHAN = Object.fromEntries(
  Object.entries(SUMBER_PERUBAHAN).map(([kunci, { izin }]) => [kunci, izin]),
) as Record<SumberPerubahan, string>;

export const JUMLAH_BULAN = 12;
export const JUMLAH_HARI = 30;
const MAKS_CONTOH = 3;

export interface HitunganPerubahan {
  baru: number;
  diubah: number;
  dihapus: number;
}

export interface PerubahanHarian extends HitunganPerubahan {
  sumber: SumberPerubahan;
  hari: string;
  contoh: string[];
}

export interface BarisPerubahan extends HitunganPerubahan {
  sumber: SumberPerubahan;
  periode: string;
  contoh: string[];
}

export interface DeretPerubahan {
  periode: string[];
  baris: BarisPerubahan[];
}

export interface PerubahanMaster {
  bulanan: DeretPerubahan;
  harian: DeretPerubahan;
}

export interface TitikPerubahan extends HitunganPerubahan {
  periode: string;
  total: number;
}

const geserBulan = (bulan: string, selisih: number): string => {
  const [tahun, ke] = bulan.split("-").map(Number);
  return new Date(Date.UTC(tahun, ke - 1 + selisih, 1)).toISOString().slice(0, 7);
};

const geserHari = (hari: string, selisih: number): string => {
  const tanggal = new Date(`${hari}T00:00:00Z`);
  tanggal.setUTCDate(tanggal.getUTCDate() + selisih);
  return tanggal.toISOString().slice(0, 10);
};

const deret = (panjang: number, isi: (mundur: number) => string): string[] =>
  Array.from({ length: panjang }, (_, i) => isi(i - panjang + 1));

export const hariPertama = (hariIni: string): string => `${geserBulan(hariIni.slice(0, 7), 1 - JUMLAH_BULAN)}-01`;

export const totalPerubahan = ({ baru, diubah, dihapus }: HitunganPerubahan): number => baru + diubah + dihapus;

function gabung(harian: readonly PerubahanHarian[], periode: string[], periodeDari: (hari: string) => string): DeretPerubahan {
  const dipakai = new Set(periode);
  const perKunci = new Map<string, BarisPerubahan>();
  for (const { sumber, hari, contoh, ...n } of [...harian].sort((a, b) => b.hari.localeCompare(a.hari))) {
    const milik = periodeDari(hari);
    if (!dipakai.has(milik)) continue;
    const kunci = `${milik}:${sumber}`;
    const lama = perKunci.get(kunci) ?? { sumber, periode: milik, baru: 0, diubah: 0, dihapus: 0, contoh: [] };
    perKunci.set(kunci, {
      ...lama,
      baru: lama.baru + n.baru,
      diubah: lama.diubah + n.diubah,
      dihapus: lama.dihapus + n.dihapus,
      contoh: [...new Set([...lama.contoh, ...contoh])].slice(0, MAKS_CONTOH),
    });
  }
  return { periode, baris: [...perKunci.values()] };
}

export function susunPerubahan(harian: readonly PerubahanHarian[], hariIni: string): PerubahanMaster {
  return {
    bulanan: gabung(harian, deret(JUMLAH_BULAN, (n) => geserBulan(hariIni.slice(0, 7), n)), (hari) => hari.slice(0, 7)),
    harian: gabung(harian, deret(JUMLAH_HARI, (n) => geserHari(hariIni, n)), (hari) => hari),
  };
}

export function titikPerubahan({ periode, baris }: DeretPerubahan): TitikPerubahan[] {
  return periode.map((p) => {
    const jumlah = baris
      .filter((b) => b.periode === p)
      .reduce<HitunganPerubahan>(
        (n, b) => ({ baru: n.baru + b.baru, diubah: n.diubah + b.diubah, dihapus: n.dihapus + b.dihapus }),
        { baru: 0, diubah: 0, dihapus: 0 },
      );
    return { periode: p, ...jumlah, total: totalPerubahan(jumlah) };
  });
}

export function periodeTerakhirBerisi(titik: readonly TitikPerubahan[]): string {
  return (titik.findLast(({ total }) => total > 0) ?? titik[titik.length - 1]).periode;
}

export const barisPeriode = ({ baris }: DeretPerubahan, periode: string): BarisPerubahan[] =>
  baris.filter((b) => b.periode === periode).sort((a, b) => totalPerubahan(b) - totalPerubahan(a));
