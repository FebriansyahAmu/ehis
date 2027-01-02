import { describe, expect, it } from "vitest";
import { TANPA_SASARAN } from "@/lib/intensif/rencana/sasaran";
import type { IOEntryDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { bagiJam, jumlahPerKategori, nomorPetugas, sasaranBerlaku } from "./susunCetak";

const jam = (jumlah: number) => ({ baris: Array.from({ length: jumlah }, (_, i) => i) });
const entri = (isi: object) => ({ tipe: "intake", kategori: "IV", subKategori: "NaCl 0,9%", volume: 100, batal: null, ...isi }) as unknown as IOEntryDTO;

describe("cetakan lembar pantau", () => {
  it("24 jam muat dalam satu tabel", () => {
    expect(bagiJam(Array.from({ length: 24 }, () => jam(1)))).toHaveLength(1);
    expect(bagiJam(Array.from({ length: 24 }, () => jam(0)))).toHaveLength(1);
    expect(bagiJam([...Array.from({ length: 23 }, () => jam(1)), jam(5)])).toHaveLength(1);
  });

  it("yang tidak muat dibagi rata, satu jam tidak pernah terpotong", () => {
    const lebar = (isi: { baris: unknown[] }[][]) => isi.map((bagian) => bagian.map(({ baris }) => baris.length));
    expect(lebar(bagiJam([...Array.from({ length: 23 }, () => jam(1)), jam(7)])).map((bagian) => bagian.length)).toEqual([15, 9]);
    expect(lebar(bagiJam([jam(3), jam(3), jam(3)], 7))).toEqual([[3, 3], [3]]);
    expect(bagiJam(Array.from({ length: 24 }, () => jam(4))).map((bagian) => bagian.length)).toEqual([6, 6, 6, 6]);
  });

  it("petugas diberi nomor menurut urutan mencatat", () => {
    expect([...nomorPetugas([{ perawat: "Ani" }, { perawat: "Budi" }, { perawat: "Ani" }])]).toEqual([["Ani", 1], ["Budi", 2]]);
  });

  it("cairan dijumlah per jenis, yang dibatalkan tidak ikut", () => {
    const hasil = jumlahPerKategori([entri({}), entri({ volume: 50 }), entri({ volume: 900, batal: {} }), entri({ tipe: "output", kategori: "Urine", subKategori: null })], "intake");
    expect(hasil).toEqual([{ label: "Cairan infus, NaCl 0,9%", volume: 150 }]);
  });

  it("sasaran ditulis saat berubah saja", () => {
    const baris = (waktuObservasi: string, min: number | null) => ({ waktuObservasi, sasaran: { ...TANPA_SASARAN, map: min === null ? null : { min, maks: null } } });
    expect(sasaranBerlaku([baris("a", null), baris("b", 65), baris("c", 65), baris("d", 70), baris("e", null)])).toEqual([
      { sejak: "b", isi: "MAP minimal 65 mmHg" }, { sejak: "d", isi: "MAP minimal 70 mmHg" }, { sejak: "e", isi: "Tanpa sasaran" },
    ]);
  });
});
