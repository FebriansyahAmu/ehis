export const KELOMPOK_KESIAPAN = {
  dokter: "Dokter",
  layanan: "Layanan",
  tarif: "Tarif",
  satusehat: "SATUSEHAT",
} as const;

export type KelompokKesiapan = keyof typeof KELOMPOK_KESIAPAN;

interface AturanButir {
  kelompok: KelompokKesiapan;
  label: string;
  satuan: string;
  akibat: string;
  izin: string;
  href: string;
}

const HREF = {
  penugasan: "/ehis-master/mapping?sub=sdm",
  layanan: "/ehis-master/mapping?sub=layanan",
  tarif: "/ehis-master/mapping?sub=tarif",
  obatDepo: "/ehis-master/mapping?sub=formularium",
  bmhpDepo: "/ehis-master/mapping?sub=formularium&katalog=bmhp",
  dpjp: "/ehis-master/mapping?sub=dpjp-bpjs",
  dokter: "/ehis-master/dokter",
  jadwal: "/ehis-master/jadwal-dokter",
  obat: "/ehis-master/katalog-obat",
  bmhp: "/ehis-master/katalog-bmhp",
  laboratorium: "/ehis-master/katalog-lab",
  radiologi: "/ehis-master/katalog-radiologi",
} as const;

export const ATURAN_KESIAPAN = {
  dokterRuangan: {
    kelompok: "dokter", label: "Dokter ditugaskan ke ruangan", satuan: "dokter",
    akibat: "Tidak bisa dipilih saat pasien didaftarkan", izin: "master.dokter", href: HREF.penugasan,
  },
  dokterStr: {
    kelompok: "dokter", label: "Nomor STR dokter", satuan: "dokter",
    akibat: "Bukti registrasi belum tercatat", izin: "master.dokter", href: HREF.dokter,
  },
  dokterSip: {
    kelompok: "dokter", label: "SIP dokter masih berlaku", satuan: "dokter",
    akibat: "SIP belum diisi atau sudah lewat", izin: "master.dokter", href: HREF.dokter,
  },
  dokterDpjp: {
    kelompok: "dokter", label: "Dokter terhubung ke DPJP BPJS", satuan: "dokter",
    akibat: "SEP terbit tanpa kode DPJP", izin: "master.mapping", href: HREF.dpjp,
  },
  poliJadwal: {
    kelompok: "dokter", label: "Poliklinik punya jadwal dokter", satuan: "poliklinik",
    akibat: "Dokternya tidak muncul di anjungan", izin: "master.dokter", href: HREF.jadwal,
  },
  tindakanRuangan: {
    kelompok: "layanan", label: "Tindakan dipakai di ruangan", satuan: "tindakan",
    akibat: "Tidak muncul di tab Tindakan", izin: "master.katalog", href: HREF.layanan,
  },
  laboratoriumRuangan: {
    kelompok: "layanan", label: "Tes lab dipakai di laboratorium", satuan: "tes",
    akibat: "Tidak bisa dipesan dokter", izin: "master.katalog", href: HREF.layanan,
  },
  radiologiRuangan: {
    kelompok: "layanan", label: "Pemeriksaan dipakai di radiologi", satuan: "pemeriksaan",
    akibat: "Tidak bisa dipesan dokter", izin: "master.katalog", href: HREF.layanan,
  },
  obatDepo: {
    kelompok: "layanan", label: "Obat tersedia di depo", satuan: "obat",
    akibat: "Tidak muncul saat dokter menulis resep", izin: "master.katalog", href: HREF.obatDepo,
  },
  bmhpDepo: {
    kelompok: "layanan", label: "BMHP tersedia di depo", satuan: "BMHP",
    akibat: "Tidak muncul di order BMHP", izin: "master.katalog", href: HREF.bmhpDepo,
  },
  tindakanTarif: {
    kelompok: "tarif", label: "Tindakan bertarif", satuan: "tindakan",
    akibat: "Ada kelas atau unit yang belum punya tarifnya", izin: "master.tarif", href: HREF.tarif,
  },
  laboratoriumTarif: {
    kelompok: "tarif", label: "Tes lab bertarif", satuan: "tes",
    akibat: "Ada kelas atau unit yang belum punya tarifnya", izin: "master.tarif", href: HREF.tarif,
  },
  radiologiTarif: {
    kelompok: "tarif", label: "Pemeriksaan radiologi bertarif", satuan: "pemeriksaan",
    akibat: "Ada kelas atau unit yang belum punya tarifnya", izin: "master.tarif", href: HREF.tarif,
  },
  kamarTarif: {
    kelompok: "tarif", label: "Kelas kamar bertarif", satuan: "kelas",
    akibat: "Biaya kamar memakai harga bawaan sistem", izin: "master.tarif", href: HREF.tarif,
  },
  obatHarga: {
    kelompok: "tarif", label: "Obat punya harga", satuan: "obat",
    akibat: "Ditagih nol rupiah", izin: "master.katalog", href: HREF.obat,
  },
  bmhpHarga: {
    kelompok: "tarif", label: "BMHP punya harga", satuan: "BMHP",
    akibat: "Ditagih nol rupiah", izin: "master.katalog", href: HREF.bmhp,
  },
  obatKfa: {
    kelompok: "satusehat", label: "Obat berkode KFA produk", satuan: "obat",
    akibat: "Penyerahannya tidak terkirim ke SATUSEHAT", izin: "master.katalog", href: HREF.obat,
  },
  laboratoriumLoinc: {
    kelompok: "satusehat", label: "Tes lab berkode LOINC", satuan: "tes",
    akibat: "Permintaannya tidak terkirim ke SATUSEHAT", izin: "master.katalog", href: HREF.laboratorium,
  },
  parameterLoinc: {
    kelompok: "satusehat", label: "Parameter lab berkode LOINC", satuan: "parameter",
    akibat: "Hasilnya tidak terkirim ke SATUSEHAT", izin: "master.katalog", href: HREF.laboratorium,
  },
  radiologiLoinc: {
    kelompok: "satusehat", label: "Pemeriksaan radiologi berkode LOINC", satuan: "pemeriksaan",
    akibat: "Hasilnya tidak terkirim ke SATUSEHAT", izin: "master.katalog", href: HREF.radiologi,
  },
} as const satisfies Record<string, AturanButir>;

export type KunciKesiapan = keyof typeof ATURAN_KESIAPAN;

export const IZIN_KESIAPAN = Object.fromEntries(
  Object.entries(ATURAN_KESIAPAN).map(([kunci, { izin }]) => [kunci, izin]),
) as Record<KunciKesiapan, string>;

export interface ButirKesiapan {
  kunci: KunciKesiapan;
  terisi: number;
  total: number;
}

export interface KesiapanTampil extends ButirKesiapan, AturanButir {
  persen: number;
}

export type SaringanKesiapan = "kurang" | "semua" | KelompokKesiapan;

export function persenTerisi({ terisi, total }: Pick<ButirKesiapan, "terisi" | "total">): number {
  if (total <= 0) return 0;
  const persen = Math.floor((terisi / total) * 100);
  return terisi > 0 ? Math.max(persen, 1) : persen;
}

export function susunKesiapan(butir: readonly ButirKesiapan[]): KesiapanTampil[] {
  return butir
    .filter(({ total }) => total > 0)
    .map((b) => ({ ...ATURAN_KESIAPAN[b.kunci], ...b, persen: persenTerisi(b) }))
    .sort((a, b) => a.persen - b.persen || b.total - b.terisi - (a.total - a.terisi));
}

export const belumLengkap = ({ terisi, total }: Pick<ButirKesiapan, "terisi" | "total">): boolean => terisi < total;

export function skorKesiapan(daftar: readonly KesiapanTampil[]): number | null {
  if (daftar.length === 0) return null;
  return Math.floor(daftar.reduce((jumlah, { persen }) => jumlah + persen, 0) / daftar.length);
}

export function palingKurang(daftar: readonly KesiapanTampil[], jumlah: number): KesiapanTampil[] {
  const kurang = daftar.filter(belumLengkap);
  const terdepan = kurang.filter((b, i) => kurang.findIndex(({ kelompok }) => kelompok === b.kelompok) === i);
  return [...new Set([...terdepan, ...kurang])].slice(0, jumlah);
}

export function saringKesiapan(daftar: readonly KesiapanTampil[], saringan: SaringanKesiapan): KesiapanTampil[] {
  if (saringan === "semua") return [...daftar];
  if (saringan === "kurang") return daftar.filter(belumLengkap);
  return daftar.filter(({ kelompok }) => kelompok === saringan);
}
