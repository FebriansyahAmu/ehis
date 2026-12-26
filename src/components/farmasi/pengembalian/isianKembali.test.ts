import { describe, expect, it } from "vitest";
import type { ObatBisaKembaliDTO } from "@/lib/schemas/pengembalian/pengembalian";
import { galatKembali, KEMBALI_KOSONG, pilihBaris, susunKembali } from "./isianKembali";

const obat = (id: string, maks: number) => ({ resepItemId: id, namaObat: id, satuan: "vial", maks }) as ObatBisaKembaliDTO;
const SEFTRIAKSON = obat("a", 6);
const KETOROLAK = obat("b", 2);
const DAFTAR = [SEFTRIAKSON, KETOROLAK];

describe("isian pengembalian obat", () => {
  it("memakai alasan yang sama untuk obat berikutnya", () => {
    const satu = pilihBaris(KEMBALI_KOSONG, SEFTRIAKSON, true);
    expect(satu.baris.a).toEqual({ jumlah: "6", kondisi: "Baik", alasan: "" });
    const beralasan = { ...satu, baris: { a: { ...satu.baris.a, alasan: "Pasien Pulang" as const } } };
    expect(pilihBaris(beralasan, KETOROLAK, true).baris.b.alasan).toBe("Pasien Pulang");
    expect(pilihBaris(beralasan, SEFTRIAKSON, false).baris).toEqual({});
  });

  it("menahan jumlah di luar yang diserahkan dan alasan yang belum jelas", () => {
    const isian = { catatan: " ", baris: {
      a: { jumlah: "7", kondisi: "Baik" as const, alasan: "" as const },
      b: { jumlah: "2", kondisi: "Rusak" as const, alasan: "Lainnya" as const },
    } };
    expect(galatKembali(isian, DAFTAR).map(({ obatId, medan }) => `${obatId}:${medan}`)).toEqual(["a:jumlah", "a:alasan", "b:catatan"]);
    expect(galatKembali({ ...isian, catatan: "Salah ambil", baris: { b: isian.baris.b } }, DAFTAR)).toEqual([]);
  });

  it("hanya mengirim obat yang dipilih", () => {
    const isian = { catatan: " sisa ", baris: { b: { jumlah: "1", kondisi: "Baik" as const, alasan: "Pasien Pulang" as const } } };
    expect(susunKembali(isian, DAFTAR)).toEqual({
      catatan: "sisa", items: [{ resepItemId: "b", jumlah: 1, kondisi: "Baik", alasan: "Pasien Pulang" }],
    });
  });
});
