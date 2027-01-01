import { dalamCakupan, petugasIntensif, type PetugasCakupan } from "@/lib/auth/aksesArea";
import type * as papanDal from "@/lib/dal/intensif/papanDal";
import type { BarisOksigen, BarisRencana } from "@/lib/dal/intensif/rencanaPantauDal";
import { perluJawaban, tulisKeputusan, type Jawaban } from "@/lib/intensif/jawaban";
import { siapKeluar } from "@/lib/intensif/keluar";
import type { Arah } from "@/lib/intensif/kriteria/kriteria";
import { kembaliCepat, masukIntensif, masukJenis } from "@/lib/intensif/masuk";
import { penilaianBerlaku } from "@/lib/intensif/penilaianBerlaku";
import type { Prioritas } from "@/lib/intensif/kriteria/penilaian";
import { jadwalPantau } from "@/lib/intensif/pantauan";
import { jedaBerlaku } from "@/lib/intensif/rencana/jeda";
import { luarSasaran, type Sasaran } from "@/lib/intensif/rencana/sasaran";
import { daftarVasoaktif, type ObatDiresepkan } from "@/lib/intensif/vasoaktif";
import { belumDiadmisi, LABEL_AREA } from "@/lib/kunjungan/areaRawat";
import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import type { RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import type {
  BedIntensifDTO, KonfirmasiIntensifDTO, MenungguIntensifDTO, PapanIntensifDTO, PasienIntensifDTO, RuanganIntensifDTO, UkuranPapan,
} from "@/lib/schemas/intensif/papan";
import { berwaktu } from "@/lib/services/vital/barisVital";
import { rsDayDiff } from "@/lib/time/rsTime";
import { bacaUkuran, type Bacaan } from "@/lib/vital/bacaan";
import { mapTerkini, susunTerkini, tanpaUkuran } from "@/lib/vital/terkini";
import { susunIdentitas } from "./identitas";
import { jawabanUntuk, keJawabanDTO } from "./jawabanDto";
import { rangkaiRawat, type AsalIgd, type RangkaianRawat } from "./rawatIntensif";
import { susunKeadaanRencana } from "./rencanaPantau/keadaanRencana";

type Baris<K extends keyof typeof papanDal> = (typeof papanDal)[K] extends (...args: never[]) => Promise<(infer R)[]> ? R : never;
type BarisPasien = Baris<"listPasien"> & { rangkaian: RangkaianRawat; resusitasi: RingkasResusitasiDTO };
type BarisRuangan = Baris<"listRuangan">;
type BarisAdmisi = Baris<"listAdmisi">;
type BarisPindah = Baris<"listPindah">;
type BarisAlokasi = Baris<"listAlokasi">;
type BarisPenilaian = Baris<"listPenilaian">;
type BarisKonfirmasi = Baris<"listPerluKonfirmasi">;

export interface BahanPapan {
  pasien: readonly BarisPasien[];
  ruangan: readonly BarisRuangan[];
  admisi: readonly BarisAdmisi[];
  pindah: readonly BarisPindah[];
  asalIgd: AsalIgd;
  berkriteria: readonly string[];
  perluKonfirmasi: readonly BarisKonfirmasi[];
  alokasi: readonly BarisAlokasi[];
  pengukuran: readonly Baris<"pengukuranTerbaru">[];
  terakhirDiukur: readonly Baris<"terakhirDiukur">[];
  rencana: readonly BarisRencana[];
  oksigen: readonly BarisOksigen[];
  penilaian: readonly BarisPenilaian[];
  obat: ReadonlyMap<string, readonly ObatDiresepkan[]>;
  namaDpjp: (id: string | null) => string | null;
}

interface Konteks {
  petugas: PetugasCakupan;
  kini: Date;
}

const angkaDulu = new Intl.Collator("id", { numeric: true, sensitivity: "base" });

const menitSejak = (pada: Date, kini: Date): number => Math.max(Math.floor((kini.getTime() - pada.getTime()) / 60_000), 0);

function ringkasPenilaian(
  { kunjunganIds, rawat }: RangkaianRawat, jenis: RuanganIntensifDTO["jenis"], { penilaian, berkriteria }: BahanPapan, { kini }: Konteks,
): Pick<PasienIntensifDTO, "prioritas" | "kriteriaBelum" | "siapKeluarMenit" | "menungguDokter"> {
  const milik = penilaian.filter((p) => kunjunganIds.includes(p.kunjunganId));
  const { semua, masuk, keluar } = penilaianBerlaku(milik, masukJenis(rawat, jenis), jenis);
  return {
    prioritas: (masuk?.prioritas ?? null) as Prioritas | null,
    kriteriaBelum: !masuk && berkriteria.includes(jenis),
    siapKeluarMenit: siapKeluar(keluar) ? menitSejak(keluar.disetujuiAt, kini) : null,
    menungguDokter: semua.some((p) => p.disetujuiAt === null),
  };
}

const ukuranPapan = ({ nilai, alasan, waktu }: Bacaan, luar: UkuranPapan["luar"]): UkuranPapan | null => (waktu ? { nilai, alasan, waktu, luar } : null);

function susunTandaVital(
  terakhirAt: Date | null, pengukuran: BahanPapan["pengukuran"], sasaran: Sasaran,
): PasienIntensifDTO["tandaVital"] {
  if (!terakhirAt) return null;
  const terkini = susunTerkini(pengukuran.map(berwaktu)) ?? tanpaUkuran();
  const td = bacaUkuran("td", terkini);
  const map = mapTerkini(terkini);
  return {
    map: map
      ? ukuranPapan({ ...td, nilai: String(map.nilai), alasan: null, waktu: map.waktu }, luarSasaran("map", map.nilai, sasaran))
      : ukuranPapan({ ...td, nilai: td.nilai && `TD ${td.nilai}` }, null),
    spo2: ukuranPapan(bacaUkuran("spo2", terkini), luarSasaran("spo2", terkini.vitalSigns.spo2, sasaran)),
    waktu: terakhirAt.toISOString(),
  };
}

function susunPasien(p: BarisPasien, jenis: RuanganIntensifDTO["jenis"], bahan: BahanPapan, konteks: Konteks): PasienIntensifDTO {
  const { kini, petugas } = konteks;
  const { kunjunganIds, rawat, igd } = p.rangkaian;
  const { pada: masukAt } = masukIntensif(rawat);
  const milik = <T extends { kunjunganId: string }>(baris: readonly T[]): T[] => baris.filter((b) => kunjunganIds.includes(b.kunjunganId));
  const waktuUkur = milik(bahan.terakhirDiukur).map((t) => t.waktu.getTime());
  const terakhirAt = waktuUkur.length > 0 ? new Date(Math.max(...waktuUkur)) : null;
  const { berlaku, sasaranPada } = susunKeadaanRencana({ rencana: milik(bahan.rencana), oksigen: milik(bahan.oksigen), rawat, jenis }, kini);
  const { jedaMenit } = jedaBerlaku(jenis, berlaku);
  const { jatuhTempoAt, lewatMenit } = jadwalPantau({ jedaMenit, masukAt, terakhirAt, kini });
  const [ventilasi] = [...p.ventilasi, ...(igd?.ventilasi ?? [])];
  return {
    ...susunIdentitas(p, bahan.namaDpjp, kini),
    belumDiadmisi: belumDiadmisi(p),
    bisaDibuka: dalamCakupan(petugas, p),
    hariKe: rsDayDiff(masukAt, kini) + 1,
    resusitasi: p.resusitasi,
    ventilator: ventilasi ? { invasif: ventilasi.jenis === "Invasif", mulaiAt: ventilasi.mulaiAt.toISOString() } : null,
    vasoaktif: daftarVasoaktif(bahan.obat.get(p.id) ?? []),
    ...ringkasPenilaian(p.rangkaian, jenis, bahan, konteks),
    kembaliJam: kembaliCepat(rawat, masukAt),
    tandaVital: susunTandaVital(terakhirAt, milik(bahan.pengukuran), sasaranPada(kini)),
    pantauan: { jatuhTempoAt: jatuhTempoAt.toISOString(), lewatMenit },
    pindahKe: p.mutasi.find((m) => m.status === "Diajukan" && m.keRuanganId !== p.ruanganId)?.keRuanganNama ?? null,
  };
}

function susunRuangan(r: BarisRuangan, bahan: BahanPapan, konteks: Konteks): RuanganIntensifDTO[] {
  const { locationType: jenis } = r;
  if (!ruangIntensif(jenis)) return [];
  const aktif = r.active && r.deletedAt === null;
  const penghuni = new Map(bahan.pasien.filter((p) => p.ruanganId === r.id).map((p) => [p.id, susunPasien(p, jenis, bahan, konteks)]));
  if (!aktif && penghuni.size === 0) return [];

  const bed = r.beds.map(({ status, ...identitasBed }): BedIntensifDTO => {
    const alokasi = bahan.alokasi.filter((a) => a.bedId === identitasBed.id);
    const ditempati = alokasi.find((a) => a.status === "Occupied");
    if (ditempati) return { ...identitasBed, state: "occupied", pasien: penghuni.get(ditempati.kunjunganId) ?? null, atasNama: ditempati.kunjungan.pasien.nama };
    const dipesan = alokasi.find((a) => a.status === "Reserved");
    if (dipesan) return { ...identitasBed, state: "reserved", pasien: null, atasNama: dipesan.kunjungan.pasien.nama };
    return { ...identitasBed, state: aktif && status === "active" ? "available" : "inactive", pasien: null, atasNama: null };
  });

  const berbed = new Set(bed.map((b) => b.pasien?.kunjunganId));
  return [{
    id: r.id,
    nama: r.nama,
    jenis,
    bed: bed.toSorted((a, b) => angkaDulu.compare(a.nama, b.nama) || angkaDulu.compare(a.kode, b.kode)),
    tanpaBed: [...penghuni.values()].filter((p) => !berbed.has(p.kunjunganId)),
  }];
}

function susunMenunggu(bahan: BahanPapan, konteks: Konteks): MenungguIntensifDTO[] {
  const { petugas, kini } = konteks;
  const ruangan = new Map(bahan.ruangan.map((r) => [r.id, r]));
  const bedDipesan = new Map(bahan.alokasi.filter((a) => a.status === "Reserved").map((a) => [a.kunjunganId, a.bedId]));
  const namaBed = new Map(bahan.ruangan.flatMap((r) => r.beds).map((b) => [b.id, b.nama]));
  const bedUntuk = (kunjunganId: string) => namaBed.get(bedDipesan.get(kunjunganId) ?? "") ?? null;
  const dijawab = bahan.penilaian.filter((p) => p.jawaban !== null);
  const bisaMenjawab = petugasIntensif(petugas);
  const keadaan = (kunjungan: BarisAdmisi | BarisPindah["kunjungan"], mutasiId: string | null) => ({
    kembaliJam: kembaliCepat(rangkaiRawat(kunjungan, bahan.asalIgd).rawat, kini),
    jawaban: keJawabanDTO(jawabanUntuk(dijawab, { kunjunganId: kunjungan.id, mutasiId })),
    bisaMenjawab,
    bisaTiba: bisaMenjawab || dalamCakupan(petugas, kunjungan),
  });

  const admisi = bahan.admisi.map((k): MenungguIntensifDTO => ({
    ...susunIdentitas(k, bahan.namaDpjp, kini),
    mutasiId: null,
    asal: k.asalMasuk ?? "Pendaftaran",
    ruanganNama: ruangan.get(k.ruanganId ?? "")?.nama ?? "",
    bedNama: bedUntuk(k.id),
    sejakAt: k.waktuKunjungan.toISOString(),
    lembarTransfer: null,
    perluJawaban: true,
    ...keadaan(k, null),
  }));

  const pindah = bahan.pindah.filter((m) => m.dariRuanganId !== m.keRuanganId).map((m): MenungguIntensifDTO => ({
    ...susunIdentitas(m.kunjungan, bahan.namaDpjp, kini),
    mutasiId: m.id,
    asal: m.dariRuanganNama ?? LABEL_AREA[m.kunjungan.areaRawat],
    ruanganNama: m.keRuanganNama,
    bedNama: bedUntuk(m.kunjungan.id) ?? m.keBedKode,
    sejakAt: m.diajukanAt.toISOString(),
    lembarTransfer: m.lembarTransfer !== null,
    perluJawaban: perluJawaban(m.dariKelas, m.keKelas),
    ...keadaan(m.kunjungan, m.id),
  }));

  return [...admisi, ...pindah].sort((a, b) => a.sejakAt.localeCompare(b.sejakAt));
}

const susunKonfirmasi = ({ kunjungan, createdAt, ...p }: BarisKonfirmasi): KonfirmasiIntensifDTO => ({
  id: p.id,
  kunjunganId: kunjungan.id,
  nama: kunjungan.pasien.nama,
  noRm: kunjungan.pasien.noRm,
  ruanganNama: p.ruanganNama,
  keputusan: tulisKeputusan({ ...p, arah: p.arah as Arah, jawaban: p.jawaban as Jawaban | null, prioritas: p.prioritas as Prioritas | null }),
  alasan: p.alasan,
  penilai: p.penilai,
  dinilaiAt: createdAt.toISOString(),
});

export function susunPapan(bahan: BahanPapan, konteks: Konteks): PapanIntensifDTO {
  return {
    ruangan: bahan.ruangan
      .flatMap((r) => susunRuangan(r, bahan, konteks))
      .sort((a, b) => angkaDulu.compare(a.nama, b.nama)),
    menunggu: susunMenunggu(bahan, konteks),
    perluKonfirmasi: bahan.perluKonfirmasi.map(susunKonfirmasi),
  };
}
