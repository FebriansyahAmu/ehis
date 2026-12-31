import { dalamCakupan, petugasIntensif, type PetugasCakupan } from "@/lib/auth/aksesArea";
import type * as papanDal from "@/lib/dal/intensif/papanDal";
import { perluJawaban, tulisKeputusan, type Jawaban } from "@/lib/intensif/jawaban";
import type { Arah } from "@/lib/intensif/kriteria/kriteria";
import { masukIntensif, masukJenis, sejakMasuk } from "@/lib/intensif/masuk";
import type { Prioritas } from "@/lib/intensif/kriteria/penilaian";
import { jadwalPantau, tekananRataRata } from "@/lib/intensif/pantauan";
import { daftarVasoaktif, type ObatDiresepkan } from "@/lib/intensif/vasoaktif";
import { belumDiadmisi, LABEL_AREA } from "@/lib/kunjungan/areaRawat";
import { labelUsia } from "@/lib/pasien/usia";
import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import type {
  BedIntensifDTO, IdentitasIntensifDTO, KonfirmasiIntensifDTO, MenungguIntensifDTO, PapanIntensifDTO, PasienIntensifDTO, RuanganIntensifDTO,
} from "@/lib/schemas/intensif/papan";
import { rsDayDiff, rsDayKey } from "@/lib/time/rsTime";
import { jawabanUntuk, keJawabanDTO } from "./jawabanDto";
import type { RangkaianRawat } from "./rawatIntensif";

type Baris<K extends keyof typeof papanDal> = (typeof papanDal)[K] extends (...args: never[]) => Promise<(infer R)[]> ? R : never;
type BarisPasien = Baris<"listPasien"> & { rangkaian: RangkaianRawat };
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
  berkriteria: readonly string[];
  perluKonfirmasi: readonly BarisKonfirmasi[];
  alokasi: readonly BarisAlokasi[];
  tandaVital: readonly papanDal.TandaVitalTerakhir[];
  penilaian: readonly BarisPenilaian[];
  obat: ReadonlyMap<string, readonly ObatDiresepkan[]>;
  namaDpjp: (id: string | null) => string | null;
}

interface Konteks {
  petugas: PetugasCakupan;
  kini: Date;
}

const angkaDulu = new Intl.Collator("id", { numeric: true, sensitivity: "base" });

function identitas({ id, dpjpId, pasien }: Pick<BarisPasien, "id" | "dpjpId" | "pasien">, { namaDpjp }: BahanPapan, { kini }: Konteks): IdentitasIntensifDTO {
  return {
    kunjunganId: id,
    nama: pasien.nama,
    noRm: pasien.noRm,
    gender: pasien.gender,
    usia: labelUsia(pasien.tanggalLahir?.toISOString(), rsDayKey(kini)),
    dpjpNama: namaDpjp(dpjpId),
  };
}

function ringkasPenilaian(
  { kunjunganIds, rawat }: RangkaianRawat, jenis: RuanganIntensifDTO["jenis"], { penilaian, berkriteria }: BahanPapan,
): Pick<PasienIntensifDTO, "prioritas" | "kriteriaBelum" | "siapKeluar" | "menungguDokter"> {
  const saatMasuk = masukJenis(rawat, jenis);
  const milik = penilaian.filter((p) => kunjunganIds.includes(p.kunjunganId) && p.jenisRuangan === jenis
    && sejakMasuk(saatMasuk, { pada: p.createdAt, jawaban: p.jawaban as Jawaban | null, mutasiId: p.mutasiId }));
  const masuk = milik.find((p) => p.arah === "Masuk" && p.memenuhi !== null);
  const keluar = milik.find((p) => p.arah === "Keluar");
  return {
    prioritas: (masuk?.prioritas ?? null) as Prioritas | null,
    kriteriaBelum: !masuk && berkriteria.includes(jenis),
    siapKeluar: !!keluar?.memenuhi && keluar.disetujuiAt !== null && (!masuk || keluar.createdAt > masuk.createdAt),
    menungguDokter: milik.some((p) => p.disetujuiAt === null),
  };
}

function susunPasien(p: BarisPasien, jenis: RuanganIntensifDTO["jenis"], bahan: BahanPapan, konteks: Konteks): PasienIntensifDTO {
  const { kini, petugas } = konteks;
  const { kunjunganIds, rawat, igd } = p.rangkaian;
  const { pada: masukAt } = masukIntensif(rawat);
  const [ukuran] = bahan.tandaVital.filter((t) => kunjunganIds.includes(t.kunjunganId)).toSorted((a, b) => b.waktu.getTime() - a.waktu.getTime());
  const { jatuhTempoAt, lewatMenit } = jadwalPantau({ jenis, masukAt, terakhirAt: ukuran?.waktu ?? null, kini });
  const [ventilasi] = [...p.ventilasi, ...(igd?.ventilasi ?? [])];
  return {
    ...identitas(p, bahan, konteks),
    belumDiadmisi: belumDiadmisi(p),
    bisaDibuka: dalamCakupan(petugas, p),
    hariKe: rsDayDiff(masukAt, kini) + 1,
    ventilator: ventilasi ? { invasif: ventilasi.jenis === "Invasif", mulaiAt: ventilasi.mulaiAt.toISOString() } : null,
    vasoaktif: daftarVasoaktif(bahan.obat.get(p.id) ?? []),
    ...ringkasPenilaian(p.rangkaian, jenis, bahan),
    tandaVital: ukuran
      ? { map: tekananRataRata(ukuran.sistolik, ukuran.diastolik), spo2: ukuran.spo2, waktu: ukuran.waktu.toISOString() }
      : null,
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
  const { petugas } = konteks;
  const ruangan = new Map(bahan.ruangan.map((r) => [r.id, r]));
  const bedDipesan = new Map(bahan.alokasi.filter((a) => a.status === "Reserved").map((a) => [a.kunjunganId, a.bedId]));
  const namaBed = new Map(bahan.ruangan.flatMap((r) => r.beds).map((b) => [b.id, b.nama]));
  const bedUntuk = (kunjunganId: string) => namaBed.get(bedDipesan.get(kunjunganId) ?? "") ?? null;
  const dijawab = bahan.penilaian.filter((p) => p.jawaban !== null);
  const bisaMenjawab = petugasIntensif(petugas);
  const keadaan = (kunjungan: Pick<BarisPasien, "id" | "unit" | "areaRawat">, mutasiId: string | null) => ({
    jawaban: keJawabanDTO(jawabanUntuk(dijawab, { kunjunganId: kunjungan.id, mutasiId })),
    bisaMenjawab,
    bisaTiba: bisaMenjawab || dalamCakupan(petugas, kunjungan),
  });

  const admisi = bahan.admisi.map((k): MenungguIntensifDTO => ({
    ...identitas(k, bahan, konteks),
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
    ...identitas(m.kunjungan, bahan, konteks),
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
