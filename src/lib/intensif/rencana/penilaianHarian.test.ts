import { describe, expect, it } from "vitest";
import { hitungPenilaian, mulaiPenilaian, type PenilaianTercatat } from "./penilaianHarian";

const KINI = new Date("2027-01-03T12:00:00.000Z");
const jamLalu = (jam: number) => new Date(KINI.getTime() - jam * 3_600_000);
const TANPA = { rass: null, cpot: null, cam: null, tidakDinilai: {} };
const nilai = (jam: number, isi: Partial<PenilaianTercatat>): PenilaianTercatat => ({ waktu: jamLalu(jam), skalaNyeri: null, tidakDinilai: {}, pantau: null, ...isi });

function hitung(tercatat: PenilaianTercatat[], { masuk = 72, kelompok = "dewasa" as "dewasa" | "anak" } = {}) {
  const hasil = hitungPenilaian(tercatat, { mulaiAt: mulaiPenilaian(jamLalu(masuk), KINI), kini: KINI, kelompok });
  return Object.fromEntries(hasil.map(({ kunci, jumlah, wajib, terakhirAt }) => [kunci, { jumlah, wajib, terakhirAt }]));
}

describe("penilaian dalam 24 jam", () => {
  it("menghitung nilai dan alasan yang tertulis, bukan yang tidak diukur", () => {
    const hasil = hitung([
      nilai(1, { skalaNyeri: 0 }),
      nilai(2, { tidakDinilai: { skalaNyeri: "Dinilai_CPOT" }, pantau: { ...TANPA, cpot: { wajah: 0, gerakan: 0, otot: 0, ventilasi: 0 } } }),
      nilai(3, { tidakDinilai: { skalaNyeri: "Menolak" } }),
      nilai(4, { tidakDinilai: { skalaNyeri: "Tidak_Diukur" } }),
      nilai(30, { skalaNyeri: 4 }),
    ]);
    expect(hasil.nyeri).toEqual({ jumlah: 3, wajib: 6, terakhirAt: jamLalu(1).toISOString() });
    expect(hasil.sedasi).toEqual({ jumlah: 0, wajib: 6, terakhirAt: null });
  });

  it("delirium terhitung juga saat pasien terlalu dalam untuk dinilai", () => {
    const hasil = hitung([
      nilai(1, { pantau: { ...TANPA, rass: -4 } }),
      nilai(2, { pantau: { ...TANPA, rass: 0 } }),
      nilai(3, { pantau: { ...TANPA, rass: 0, cam: { berubah: false, perhatian: null, pikiran: null } } }),
      nilai(4, { pantau: { ...TANPA, tidakDinilai: { rass: "Pelumpuh_Otot", cam: "Tidak_Bisa_Berkomunikasi" } } }),
    ]);
    expect([hasil.sedasi.jumlah, hasil.delirium.jumlah, hasil.delirium.wajib]).toEqual([4, 3, 2]);
  });

  it("pasien yang baru masuk tidak langsung dianggap kurang", () => {
    expect(hitung([], { masuk: 3 })).toMatchObject({ nyeri: { wajib: 0 }, delirium: { wajib: 0 } });
    expect(hitung([], { masuk: 12 })).toMatchObject({ nyeri: { wajib: 3 }, delirium: { wajib: 1 } });
  });

  it("anak hanya dinilai nyerinya", () => {
    expect(Object.keys(hitung([], { kelompok: "anak" }))).toEqual(["nyeri"]);
  });
});
