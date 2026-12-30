import { describe, expect, it } from "vitest";
import { hitungBed, komposisiBed, type KeadaanBed } from "./okupansi";
import { SEMUA, saringPeta, type RuanganPeta, type SaringanPeta } from "./petaBed";

const bed = (nama: string, state: KeadaanBed, penghuni: string | null = null) => ({
  id: nama, kode: `BD-${nama}`, nama, state, penghuni: penghuni ? { nama: penghuni, noRm: "2612-01", ket: null, href: null } : null,
});
const RUANGAN: RuanganPeta[] = [
  { id: "icu", nama: "ICU", kode: null, kelas: "ICU", kelompok: "icu", bed: [bed("Bed 1", "occupied", "Joko"), bed("Bed 2", "available"), bed("Bed 3", "inactive")] },
  { id: "hcu", nama: "HCU", kode: null, kelas: "HCU", kelompok: "hcu", bed: [bed("Bed 4", "reserved", "Siti")] },
];

const hasil = (saringan: Partial<SaringanPeta>) =>
  saringPeta(RUANGAN, { cari: "", kelompok: SEMUA, status: SEMUA, ...saringan }).map((r) => [r.id, r.bed.map((b) => b.nama)]);

describe("okupansi bed", () => {
  it("menghitung okupansi dari bed yang bisa dipakai saja", () => {
    expect(hitungBed(RUANGAN.flatMap((r) => r.bed))).toEqual({ occupied: 1, reserved: 1, available: 1, inactive: 1, total: 4, active: 3, bor: 33 });
    expect(hitungBed([])).toMatchObject({ total: 0, active: 0, bor: 0 });
  });

  it("menyusun komposisi berurutan tanpa keadaan yang kosong", () => {
    expect(komposisiBed(hitungBed(RUANGAN[0].bed))).toEqual([{ state: "occupied", n: 1 }, { state: "available", n: 1 }, { state: "inactive", n: 1 }]);
  });
});

describe("peta bed", () => {
  it("menyaring menurut kelompok dan keadaan, tanpa ruangan yang kosong", () => {
    expect(hasil({})).toEqual([["icu", ["Bed 1", "Bed 2", "Bed 3"]], ["hcu", ["Bed 4"]]]);
    expect(hasil({ kelompok: "hcu" })).toEqual([["hcu", ["Bed 4"]]]);
    expect(hasil({ status: "available" })).toEqual([["icu", ["Bed 2"]]]);
    expect(hasil({ kelompok: "hcu", status: "available" })).toEqual([]);
  });

  it("mencari bed, ruangan, nama, dan nomor rekam medis", () => {
    expect(hasil({ cari: " joko " })).toEqual([["icu", ["Bed 1"]]]);
    expect(hasil({ cari: "bd-bed 4" })).toEqual([["hcu", ["Bed 4"]]]);
    expect(hasil({ cari: "icu" })).toEqual([["icu", ["Bed 1", "Bed 2", "Bed 3"]]]);
    expect(hasil({ cari: "2612" })).toEqual([["icu", ["Bed 1"]], ["hcu", ["Bed 4"]]]);
  });
});
