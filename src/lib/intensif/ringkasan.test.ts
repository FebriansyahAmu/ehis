import { describe, expect, it } from "vitest";
import type { BedIntensifDTO, PasienIntensifDTO, RuanganIntensifDTO } from "@/lib/schemas/intensif/papan";
import { hitungBed, hitungPasien, pasienDi, saringRuangan } from "./ringkasan";

const pasien = (nama: string, isi: Partial<PasienIntensifDTO> = {}): PasienIntensifDTO => ({
  kunjunganId: nama, nama, noRm: nama, gender: "L", usia: null, dpjpNama: null, belumDiadmisi: false, bisaDibuka: true, hariKe: 1,
  ventilator: null, vasoaktif: [], tandaVital: null, pantauan: { jatuhTempoAt: "", lewatMenit: 0 }, pindahKe: null, ...isi,
});
const bed = (status: BedIntensifDTO["status"], isi: PasienIntensifDTO | null = null): BedIntensifDTO =>
  ({ id: isi?.nama ?? status, kode: "", status, pasien: isi, atasNama: null });
const ruangan = (id: string, isi: Partial<RuanganIntensifDTO>): RuanganIntensifDTO => ({ id, nama: id, jenis: "ICU", bed: [], tanpaBed: [], ...isi });

const JOKO = pasien("Joko", { ventilator: { invasif: true, mulaiAt: "" }, pantauan: { jatuhTempoAt: "", lewatMenit: 12 } });
const SITI = pasien("Siti", { pindahKe: "Melati" });
const RINA = pasien("Rina", { ventilator: { invasif: false, mulaiAt: "" } });
const SEMUA = [
  ruangan("icu", { bed: [bed("terisi", JOKO), bed("terisi", SITI), bed("kosong"), bed("dipesan"), bed("nonaktif")] }),
  ruangan("hcu", { bed: [bed("kosong"), bed("terisi")], tanpaBed: [RINA] }),
];

describe("ringkasan perawatan intensif", () => {
  it("menghitung bed yang bisa dipakai tanpa bed nonaktif", () => {
    expect(hitungBed(SEMUA)).toEqual({ terisi: 3, dipesan: 1, total: 6 });
    expect(hitungBed([])).toEqual({ terisi: 0, dipesan: 0, total: 0 });
  });

  it("menghitung pasien per keadaan, termasuk yang belum tercatat di bed", () => {
    expect(hitungPasien(SEMUA)).toEqual({ ventilator: 2, terlambat: 1, keluar: 1 });
  });

  it("menyaring pasien dan membuang ruangan yang tidak punya pasien yang cocok", () => {
    const nama = (saringan: Parameters<typeof saringRuangan>[1]) => saringRuangan(SEMUA, saringan).map((r) => [r.id, pasienDi(r).map((p) => p.nama)]);
    expect(nama("ventilator")).toEqual([["icu", ["Joko"]], ["hcu", ["Rina"]]]);
    expect(nama("terlambat")).toEqual([["icu", ["Joko"]]]);
    expect(nama("keluar")).toEqual([["icu", ["Siti"]]]);
    expect(saringRuangan(SEMUA, null)).toEqual(SEMUA);
  });
});
