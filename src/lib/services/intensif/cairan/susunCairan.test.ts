import { describe, expect, it } from "vitest";
import type { BarisTerapiMasuk } from "@/lib/dal/intensif/terapiMasukDal";
import type { IOEntryDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { ATURAN_BAWAAN, dinasPada } from "@/lib/shift/jamShift";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { keTerapiMasuk, susunCairan, type BahanCairan } from "./susunCairan";

const jam = (teks: string) => parseClientDateTime(teks)!;
const entri = (pukul: string, kategori: IOEntryDTO["kategori"], volume: number, lain: Partial<IOEntryDTO> = {}): IOEntryDTO => ({
  id: pukul, pada: jam(pukul).toISOString(), waktu: pukul.slice(11), ...dinasPada(ATURAN_BAWAAN, pukul),
  tipe: kategori === "Urine" ? "output" : "intake", kategori, subKategori: "", volume, catatan: "", pencatat: "Ns. Ani", lain: false, asal: null, batal: null, ...lain,
});
const urineTiapJam = (dari: number, sampai: number, volume: number) =>
  Array.from({ length: sampai - dari + 1 }, (_, i) => entri(`2027-01-02T${String(dari + i).padStart(2, "0")}:00`, "Urine", volume));

const bahan = (isi: IOEntryDTO[], ganti: Partial<BahanCairan> = {}): BahanCairan => ({
  sumber: {
    entri: isi, pengukuran: [{ tanggal: "2027-01-02", beratBadan: 60, suhu: 37 }], iwlManual: [], aturan: ATURAN_BAWAAN,
    masa: { mulai: "2027-01-01T10:00", akhir: null }, kini: "2027-01-02T13:00",
  },
  tanggal: "2027-01-02",
  rentang: { mulaiAt: jam("2027-01-02T07:00"), akhirAt: jam("2027-01-03T07:00") },
  kini: jam("2027-01-02T13:00"),
  terapi: [],
  obat: [],
  tandaiKurang: true,
  ...ganti,
});

describe("cairan di lembar pantau", () => {
  it("urine yang kurang sejak sebelum lembar dimulai ikut diperhitungkan", () => {
    const { jam: perJam, laju } = susunCairan(bahan(urineTiapJam(1, 9, 20)));
    expect(perJam.slice(0, 4).map((j) => [j.urine, j.laju?.kurang ?? null])).toEqual([[20, true], [20, true], [20, true], [null, null]]);
    expect(laju).toMatchObject({ pada: jam("2027-01-02T09:00").toISOString(), jam: 1, kurangJam: 8, kurang: true });
  });

  it("pada anak lajunya tetap dihitung tetapi tidak ditandai", () => {
    expect(susunCairan(bahan(urineTiapJam(1, 9, 20), { tandaiKurang: false })).laju).toMatchObject({ kurangJam: 8, kurang: false });
  });

  it("catatan yang dibatalkan tidak ikut dihitung di mana pun", () => {
    const batal = { pada: "", oleh: "Ns. Budi", alasan: "Salah pasien" };
    const hasil = susunCairan(bahan([...urineTiapJam(7, 8, 60), entri("2027-01-02T09:00", "Urine", 900, { batal }), entri("2027-01-02T09:00", "IV", 500, { batal })]));
    expect(hasil).toMatchObject({ hari: { masuk: 0, keluar: 120 }, laju: { perKgJam: 1 } });
    expect(hasil.jam[2].entri).toHaveLength(2);
  });

  it("berat yang belum diukur membuat laju dan IWL kosong, balansnya tetap ada", () => {
    const tanpaBerat = bahan(urineTiapJam(7, 9, 20));
    const hasil = susunCairan({ ...tanpaBerat, sumber: { ...tanpaBerat.sumber, pengukuran: [] } });
    expect(hasil).toMatchObject({ laju: null, hari: { iwl: null, selisih: -60 } });
    expect(hasil.jam[2].balans).toBe(-60);
  });

  it("hari tanpa catatan cairan tidak menampilkan balans yang hanya berisi IWL", () => {
    const hasil = susunCairan(bahan([]));
    expect(hasil.hari).toMatchObject({ tercatat: false, iwl: expect.any(Number) });
    expect(hasil.jam.every(({ balans }) => balans === null)).toBe(true);
  });

  it("infus memakai kecepatan catatannya, atau kecepatan instruksinya saat mulai", () => {
    const infus = {
      jenis: "Cairan", instruksi: { mlPerJam: 100 },
      catatan: [{ jenis: "Mulai", waktu: jam("2027-01-02T07:00"), data: {} }, { jenis: "Observasi", waktu: jam("2027-01-02T09:00"), data: { mlPerJam: 50 } }],
    } as unknown as BarisTerapiMasuk;
    expect(keTerapiMasuk(infus).catatan.map(({ nilai }) => nilai)).toEqual([100, 50]);
    expect(susunCairan(bahan([], { terapi: [infus] })).belumTercatat).toEqual([{ jenis: "Infus", diberikan: 400, tercatat: 0 }]);
  });
});
