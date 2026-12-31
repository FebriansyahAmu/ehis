import { dalamCakupan, type PetugasCakupan } from "@/lib/auth/aksesArea";
import type * as papanDal from "@/lib/dal/intensif/papanDal";
import { waktuMasukIntensif, waktuMasukJenis } from "@/lib/intensif/masuk";
import type { Prioritas } from "@/lib/intensif/kriteria/penilaian";
import { jadwalPantau, tekananRataRata } from "@/lib/intensif/pantauan";
import { daftarVasoaktif, type ObatDiresepkan } from "@/lib/intensif/vasoaktif";
import { belumDiadmisi, LABEL_AREA } from "@/lib/kunjungan/areaRawat";
import { labelUsia } from "@/lib/pasien/usia";
import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import type {
  BedIntensifDTO, IdentitasIntensifDTO, MenungguIntensifDTO, PapanIntensifDTO, PasienIntensifDTO, RuanganIntensifDTO,
} from "@/lib/schemas/intensif/papan";
import { rsDayDiff, rsDayKey } from "@/lib/time/rsTime";

type Baris<K extends keyof typeof papanDal> = (typeof papanDal)[K] extends (...args: never[]) => Promise<(infer R)[]> ? R : never;
type BarisPasien = Baris<"listPasien">;
type BarisRuangan = Baris<"listRuangan">;
type BarisAdmisi = Baris<"listAdmisi">;
type BarisPindah = Baris<"listPindah">;
type BarisAlokasi = Baris<"listAlokasi">;
type BarisPenilaian = Baris<"listPenilaian">;

export interface BahanPapan {
  pasien: readonly BarisPasien[];
  ruangan: readonly BarisRuangan[];
  admisi: readonly BarisAdmisi[];
  pindah: readonly BarisPindah[];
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
  { id, mutasi }: BarisPasien, jenis: RuanganIntensifDTO["jenis"], mulaiDirawat: Date, penilaian: readonly BarisPenilaian[],
): Pick<PasienIntensifDTO, "prioritas" | "siapKeluar" | "menungguDokter"> {
  const masukAt = waktuMasukJenis(mutasi, mulaiDirawat, jenis);
  const milik = penilaian.filter((p) => p.kunjunganId === id && p.jenisRuangan === jenis && p.createdAt >= masukAt);
  const masuk = milik.find((p) => p.arah === "Masuk");
  const keluar = milik.find((p) => p.arah === "Keluar");
  return {
    prioritas: (masuk?.prioritas ?? null) as Prioritas | null,
    siapKeluar: !!keluar?.memenuhi && keluar.disetujuiAt !== null && (!masuk || keluar.createdAt > masuk.createdAt),
    menungguDokter: milik.some((p) => p.disetujuiAt === null),
  };
}

function susunPasien(p: BarisPasien, jenis: RuanganIntensifDTO["jenis"], bahan: BahanPapan, konteks: Konteks): PasienIntensifDTO {
  const { kini, petugas } = konteks;
  const mulaiDirawat = p.dilayaniAt ?? p.waktuKunjungan;
  const masukAt = waktuMasukIntensif(p.mutasi, mulaiDirawat);
  const ukuran = bahan.tandaVital.find((t) => t.kunjunganId === p.id);
  const { jatuhTempoAt, lewatMenit } = jadwalPantau({ jenis, masukAt, terakhirAt: ukuran?.waktu ?? null, kini });
  const [ventilasi] = p.ventilasi;
  return {
    ...identitas(p, bahan, konteks),
    belumDiadmisi: belumDiadmisi(p),
    bisaDibuka: dalamCakupan(petugas, p),
    hariKe: rsDayDiff(masukAt, kini) + 1,
    ventilator: ventilasi ? { invasif: ventilasi.jenis === "Invasif", mulaiAt: ventilasi.mulaiAt.toISOString() } : null,
    vasoaktif: daftarVasoaktif(bahan.obat.get(p.id) ?? []),
    ...ringkasPenilaian(p, jenis, mulaiDirawat, bahan.penilaian),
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

  const admisi = bahan.admisi.map((k): MenungguIntensifDTO => ({
    ...identitas(k, bahan, konteks),
    cara: {
      jenis: "admisi",
      kunjungan: {
        id: k.id,
        version: k.version,
        unit: k.unit,
        poli: null,
        waktuKunjungan: k.waktuKunjungan.toISOString(),
        noKunjungan: k.noKunjungan,
        pasien: { nama: k.pasien.nama },
        sep: k.sep,
      },
    },
    asal: k.asalMasuk ?? "Pendaftaran",
    ruanganNama: ruangan.get(k.ruanganId ?? "")?.nama ?? "",
    bedNama: bedUntuk(k.id),
    sejakAt: k.waktuKunjungan.toISOString(),
    bisaDiterima: dalamCakupan(petugas, k),
  }));

  const pindah = bahan.pindah.filter((m) => m.dariRuanganId !== m.keRuanganId).map((m): MenungguIntensifDTO => ({
    ...identitas(m.kunjungan, bahan, konteks),
    cara: { jenis: "pindah", mutasiId: m.id },
    asal: m.dariRuanganNama ?? LABEL_AREA[m.kunjungan.areaRawat],
    ruanganNama: m.keRuanganNama,
    bedNama: bedUntuk(m.kunjungan.id) ?? m.keBedKode,
    sejakAt: m.diajukanAt.toISOString(),
    bisaDiterima: dalamCakupan(petugas, m.kunjungan),
  }));

  return [...admisi, ...pindah].sort((a, b) => a.sejakAt.localeCompare(b.sejakAt));
}

export function susunPapan(bahan: BahanPapan, konteks: Konteks): PapanIntensifDTO {
  return {
    ruangan: bahan.ruangan
      .flatMap((r) => susunRuangan(r, bahan, konteks))
      .sort((a, b) => angkaDulu.compare(a.nama, b.nama)),
    menunggu: susunMenunggu(bahan, konteks),
  };
}
