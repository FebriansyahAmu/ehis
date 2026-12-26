import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAKS_PENERIMA } from "@/lib/schemas/farmasi/lacakBatch";
import { makeLacakBatchService } from "./lacakBatchService";

vi.mock("@/lib/dal/farmasi/lacakBatchDal", () => ({}));

const CARI = { jenis: "Obat" as const, itemId: "obat-1", batchNo: "pct-01" };
const WAKTU = new Date("2026-12-20T02:00:00.000Z");
const baris = {
  kunjunganId: "k1", noRM: "26120001", nama: "SITI", noHp: "0812", unit: "RawatInap", ruangan: "Melati", status: "InService",
  jumlah: 10, kembali: 4, pertama: WAKTU, terakhir: WAKTU, asal: ["Resep" as const], perkiraan: true, resepId: "r1", total: 41,
};

const dal = { cariBatch: vi.fn(), findKode: vi.fn(), listBatch: vi.fn(), listPenerima: vi.fn() };
const layanan = makeLacakBatchService({ dal });

beforeEach(() => {
  vi.clearAllMocks();
  dal.findKode.mockResolvedValue({ kode: "OBT-1" });
  dal.listBatch.mockResolvedValue([{ id: "b1", lokasi: "Depo Farmasi", jumlah: 12 }, { id: "b2", lokasi: "Gudang", jumlah: 0 }]);
  dal.listPenerima.mockResolvedValue([baris]);
});

describe("pasien per batch", () => {
  it("mencari di semua lokasi batch itu, dan hanya menyebut lokasi yang masih berisi", async () => {
    const hasil = await layanan.penerima(CARI);
    expect(dal.listPenerima).toHaveBeenCalledWith({ kodeObat: "OBT-1", batchIds: ["b1", "b2"], batchNo: "PCT-01" }, MAKS_PENERIMA);
    expect(hasil).toMatchObject({ total: 41, sisa: [{ lokasi: "Depo Farmasi", jumlah: 12 }] });
    expect(hasil.penerima).toEqual([{
      kunjunganId: "k1", noRM: "26120001", nama: "SITI", noHp: "0812", unit: "RawatInap", ruangan: "Melati", dilayani: true,
      jumlah: 10, kembali: 4, pertama: WAKTU.toISOString(), terakhir: WAKTU.toISOString(), asal: ["Resep"], perkiraan: true, resepId: "r1",
    }]);
  });

  it("BMHP tidak dicocokkan dengan kode obat", async () => {
    await layanan.penerima({ ...CARI, jenis: "BMHP" });
    expect(dal.listPenerima).toHaveBeenCalledWith(expect.objectContaining({ kodeObat: null }), MAKS_PENERIMA);
  });

  it("barang yang tidak ada di katalog ditolak tanpa membuka data pasien", async () => {
    dal.findKode.mockResolvedValue(null);
    await expect(layanan.penerima(CARI)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dal.listPenerima).not.toHaveBeenCalled();
  });
});
