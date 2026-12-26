import { describe, expect, it } from "vitest";
import type { PoctDTO } from "@/lib/schemas/lab/poct";
import { alatTerakhir, bodyPoct, gabungHasil, isianBaru, medanSalah, periksaPoct } from "./isianPoct";

const hasil = (id: string, waktu: string, labTestId: string, alat: string): PoctDTO => ({
  id, waktu, labTestId, alat, nama: "", petugas: "", catatan: null, nilai: [], laporanKritis: [], milikSaya: true, dibatalkan: null,
});

describe("isian POCT", () => {
  it("menunjuk medan pertama yang belum diisi", () => {
    const isian = isianBaru("Glukometer 1");
    expect(medanSalah(periksaPoct(isian))).toBe("tes");
    expect(medanSalah(periksaPoct({ ...isian, tes: "gds" }))).toBe("hasil");
    expect(medanSalah(periksaPoct({ ...isian, tes: "gds", nilai: { a: "  " } }))).toBe("hasil");
    expect(medanSalah(periksaPoct({ ...isian, tes: "gds", nilai: { a: "90" } }))).toBeUndefined();
  });

  it("mengirim semua parameter, juga yang kosong", () => {
    const baris = ["a", "b"].map((rowKey) => ({ rowKey, kode: "", nama: rowKey, kategori: "", satuan: "", rujukanStr: "" }));
    const { values } = bodyPoct({ ...isianBaru("x"), tes: "gds", nilai: { a: "90" } }, baris, []);
    expect(values).toEqual([{ rowKey: "a", nilai: "90" }, { rowKey: "b", nilai: undefined }]);
  });

  it("menawarkan alat terakhir untuk pemeriksaan yang sama", () => {
    const daftar = [hasil("2", "2026-12-26T05:00:00Z", "gds", "Glukometer 2"), hasil("1", "2026-12-26T04:00:00Z", "trop", "Strip")];
    expect(alatTerakhir(daftar, "trop")).toBe("Strip");
    expect(alatTerakhir(daftar, "lain")).toBe("Glukometer 2");
    expect(alatTerakhir([], null)).toBe("");
  });

  it("mengganti hasil yang sama dan mengurutkan dari yang terbaru", () => {
    const lama = [hasil("2", "2026-12-26T05:00:00Z", "gds", "A"), hasil("1", "2026-12-26T04:00:00Z", "gds", "A")];
    expect(gabungHasil(lama, hasil("3", "2026-12-26T04:30:00Z", "gds", "A")).map((h) => h.id)).toEqual(["2", "3", "1"]);
    expect(gabungHasil(lama, hasil("1", "2026-12-26T04:00:00Z", "gds", "B"))[1].alat).toBe("B");
  });
});
