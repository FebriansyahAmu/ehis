import { describe, expect, it } from "vitest";
import { TANPA_PENYESUAIAN } from "./hitungTagihan";
import { susunKoreksi, type BarisFinal, type ObatKembali } from "./notaKoreksi";

const OBAT: BarisFinal = { sourceRef: "resep:r:i", nama: "Seftriakson", kategori: "Obat", satuan: "vial", qty: 10, bersih: 100_000 };
const kembali = (ubahan: Partial<ObatKembali> = {}): ObatKembali => ({ sourceRef: "resep:r:i", jumlah: 4, masihDitagih: 0, sudahDikoreksi: 0, ...ubahan });
const TAGIHAN = { subtotal: 200_000, penyesuaian: TANPA_PENYESUAIAN, sisa: 200_000 };
const ringkas = (baris: ReturnType<typeof susunKoreksi>) => baris.map(({ qty, nilai }) => [qty, nilai]);

describe("susunKoreksi", () => {
  it("mengurangi sebesar obat yang kembali", () => {
    expect(susunKoreksi([OBAT], [kembali()], TAGIHAN)).toEqual([
      { sourceRef: "resep:r:i", nama: "Seftriakson", kategori: "Obat", satuan: "vial", qty: 4, nilai: 40_000 },
    ]);
  });

  it("ikut diskon dan PPN tagihan, tanpa materai", () => {
    const penyesuaian = { diskonInvoice: 20_000, ppnPct: 11, materai: 10_000 };
    expect(ringkas(susunKoreksi([OBAT], [kembali()], { ...TAGIHAN, penyesuaian }))).toEqual([[4, 39_960]]);
  });

  it("pengembalian bertahap tidak menyisakan selisih pembulatan", () => {
    const ganjil = { ...OBAT, qty: 3, bersih: 10_000 };
    const nilai = [0, 1, 2].map((sudahDikoreksi) => susunKoreksi([ganjil], [kembali({ jumlah: 1, sudahDikoreksi })], TAGIHAN)[0].nilai);
    expect(nilai).toEqual([3333, 3334, 3333]);
  });

  it("obat yang memang belum ditagih atau sudah dikoreksi tidak dikurangi lagi", () => {
    expect(ringkas(susunKoreksi([OBAT], [kembali({ masihDitagih: 8 })], TAGIHAN))).toEqual([[2, 20_000]]);
    expect(susunKoreksi([OBAT], [kembali({ sudahDikoreksi: 10 })], TAGIHAN)).toEqual([]);
    expect(susunKoreksi([], [kembali()], TAGIHAN)).toEqual([]);
  });

  it("tidak pernah melebihi sisa tagihan", () => {
    expect(ringkas(susunKoreksi([OBAT], [kembali({ jumlah: 10 })], { ...TAGIHAN, sisa: 70_000 }))).toEqual([[10, 70_000]]);
  });
});
