import { describe, expect, it, vi } from "vitest";
import type * as dalAsli from "@/lib/dal/tarif/hargaLayananDal";
import { makeKatalogOrderService } from "./katalogOrderService";
import type { KunjunganBertarif } from "./kunciTarif";

vi.mock("@/lib/dal/tarif/hargaLayananDal", () => ({}));

const vip: KunjunganBertarif = { unit: "RawatInap", kelas: "VIP", kelasHak: null, penjaminTipe: "Umum" };
const tarif = [
  { penjaminKode: "UMUM", jenisRuangan: "RAWAT_INAP:Kelas_3", harga: 50_000 },
  { penjaminKode: "UMUM", jenisRuangan: "RAWAT_INAP:VIP", harga: 90_000 },
];
const darah = { id: "t1", kode: "DR", nama: "Darah rutin", kategori: "Hematologi", tarif };
const parasetamol = { kode: "OBT-1", namaGenerik: "Parasetamol", namaDagang: "Sanmol", kekuatan: "500 mg", isHAM: false, hargaSatuan: 0 };

const layanan = (isi: Record<string, unknown>) => makeKatalogOrderService(isi as unknown as typeof dalAsli);

describe("harga order dari katalog", () => {
  it("memakai tarif sesuai kelas pasien", async () => {
    const tes = await layanan({ listLab: async () => [darah] }).lab(vip, ["t1"]);
    expect(tes("t1", "nama kiriman")).toMatchObject({ nama: "Darah rutin", tarif: { harga: 90_000 } });
  });

  it("belum bertarif bila kelasnya tidak punya tarif", async () => {
    const tes = await layanan({ listLab: async () => [darah] }).lab({ ...vip, kelas: "Kelas_1" }, ["t1"]);
    expect(tes("t1", "Darah rutin")?.tarif).toBeNull();
  });

  it("mencari tiap id satu kali, dan melewati baris tanpa id", async () => {
    const listLab = vi.fn(async () => [darah]);
    const tes = await layanan({ listLab }).lab(vip, ["t1", undefined, "t1", null]);
    expect(listLab).toHaveBeenCalledWith(["t1"], expect.anything());
    expect(tes(null, "Tes luar katalog")).toBeNull();
  });

  it("menolak pemeriksaan yang sudah dihapus dari katalog", async () => {
    const tes = await layanan({ listLab: async () => [] }).lab(vip, ["t1"]);
    expect(() => tes("t1", "Darah rutin")).toThrow(/Darah rutin sudah tidak ada di katalog/);
  });

  it("nama obat mengikuti kodenya, dan harga nol berarti belum bertarif", async () => {
    const obat = await layanan({ listObat: async () => [parasetamol] }).obat(["OBT-1", ""]);
    expect(obat("OBT-1", "nama kiriman")).toMatchObject({ nama: "Parasetamol 500 mg", harga: null, isHAM: false });
    expect(obat("", "Obat tulis tangan")).toBeNull();
  });

  it("menolak obat yang sudah dihapus dari master", async () => {
    const obat = await layanan({ listObat: async () => [] }).obat(["OBT-9"]);
    expect(() => obat("OBT-9", "Sanmol")).toThrow(/Sanmol sudah tidak ada di katalog/);
  });
});
