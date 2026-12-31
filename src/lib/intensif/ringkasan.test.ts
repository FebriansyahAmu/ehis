import { describe, expect, it } from "vitest";
import type { BedIntensifDTO, PasienIntensifDTO, RuanganIntensifDTO } from "@/lib/schemas/intensif/papan";
import { daftarPenghuni, hitungPasien, pilihPasien, type PilihanPasien } from "./ringkasan";

const pasien = (nama: string, isi: Partial<PasienIntensifDTO> = {}): PasienIntensifDTO => ({
  kunjunganId: nama, nama, noRm: `RM-${nama}`, gender: "L", usia: null, dpjpNama: null, belumDiadmisi: false, bisaDibuka: true, hariKe: 1,
  ventilator: null, vasoaktif: [], tandaVital: null, pantauan: { jatuhTempoAt: "", lewatMenit: 0 }, pindahKe: null,
  prioritas: null, kriteriaBelum: false, siapKeluarMenit: null, kembaliJam: null, menungguDokter: false, ...isi,
});
const terlambat = (lewatMenit: number) => ({ jatuhTempoAt: "", lewatMenit });
const bed = (nama: string, isi: PasienIntensifDTO | null = null): BedIntensifDTO =>
  ({ id: nama, kode: nama, nama, state: isi ? "occupied" : "available", pasien: isi, atasNama: null });
const ruangan = (id: string, isi: Partial<RuanganIntensifDTO>): RuanganIntensifDTO => ({ id, nama: id.toUpperCase(), jenis: "ICU", bed: [], tanpaBed: [], ...isi });

const JOKO = pasien("Joko", { ventilator: { invasif: true, mulaiAt: "" }, pantauan: terlambat(12), hariKe: 2 });
const SITI = pasien("Siti", { pindahKe: "Melati", dpjpNama: "dr. Budi", hariKe: 5 });
const RINA = pasien("Rina", { ventilator: { invasif: false, mulaiAt: "" }, pantauan: terlambat(90) });
const SEMUA = daftarPenghuni([
  ruangan("icu", { bed: [bed("Bed 1", SITI), bed("Bed 2"), bed("Bed 3", JOKO)] }),
  ruangan("hcu", { bed: [bed("Bed 1")], tanpaBed: [RINA] }),
]);

const nama = (pilihan: Partial<PilihanPasien>) =>
  pilihPasien(SEMUA, { saringan: null, ruanganId: null, cari: "", urut: "bed", ...pilihan }).map(({ pasien: p }) => p.nama);

describe("ringkasan perawatan intensif", () => {
  it("menyusun pasien menurut bed, termasuk yang belum tercatat di bed", () => {
    expect(SEMUA.map(({ pasien: p, bed: b, ruangan: r }) => [p.nama, b, r.nama])).toEqual([
      ["Siti", "Bed 1", "ICU"], ["Joko", "Bed 3", "ICU"], ["Rina", null, "HCU"],
    ]);
  });

  it("menghitung pasien per keadaan", () => {
    expect(hitungPasien(SEMUA)).toEqual({ ventilator: 2, terlambat: 2, keluar: 1 });
  });

  it("menghitung pasien yang dinyatakan siap keluar walaupun pindahnya belum diajukan", () => {
    expect(hitungPasien(daftarPenghuni([ruangan("icu", { bed: [bed("Bed 1", pasien("Tono", { siapKeluarMenit: 0 }))] })])).keluar).toBe(1);
  });

  it("menyaring menurut keadaan, ruangan, dan kata kunci", () => {
    expect(nama({ saringan: "ventilator" })).toEqual(["Joko", "Rina"]);
    expect(nama({ saringan: "ventilator", ruanganId: "icu" })).toEqual(["Joko"]);
    expect(nama({ saringan: "keluar" })).toEqual(["Siti"]);
    expect(nama({ cari: "budi" })).toEqual(["Siti"]);
    expect(nama({ cari: "rm-rina" })).toEqual(["Rina"]);
    expect(nama({ cari: "bed 3" })).toEqual(["Joko"]);
  });

  it("mengurutkan pantauan yang paling terlambat dulu, rawat terlama, dan nama", () => {
    expect(nama({ urut: "terlambat" })).toEqual(["Rina", "Joko", "Siti"]);
    expect(nama({ urut: "lama" })).toEqual(["Siti", "Joko", "Rina"]);
    expect(nama({ urut: "nama" })).toEqual(["Joko", "Rina", "Siti"]);
  });
});
