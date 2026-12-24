import { describe, expect, it } from "vitest";
import { jumlahkanCatatan } from "./catatanKlinis";
import { halanganBatal } from "./halanganBatal";

const KOSONG = jumlahkanCatatan([]);
const TERISI = jumlahkanCatatan([
  { kategori: "cppt", jumlah: 2 },
  { kategori: "diagnosa", jumlah: 1 },
]);

describe("halanganBatal", () => {
  it.each(["Registered", "Queued", "InService"])("%s tanpa rekam medis dan pembayaran boleh dibatalkan", (status) => {
    expect(halanganBatal({ status, catatan: KOSONG, uangDiterima: 0 })).toEqual([]);
  });

  it("menyebut rekam medis yang sudah diisi", () => {
    const [halangan, ...lain] = halanganBatal({ status: "InService", catatan: TERISI, uangDiterima: 0 });
    expect(halangan).toContain("Diagnosa, CPPT.");
    expect(lain).toEqual([]);
  });

  it("menyebut uang yang sudah diterima", () => {
    const [halangan, ...lain] = halanganBatal({ status: "Registered", catatan: KOSONG, uangDiterima: 2_000_000 });
    expect(halangan).toContain("Rp2.000.000");
    expect(lain).toEqual([]);
  });

  it("menyebut keduanya bila rekam medis dan pembayaran sudah ada", () => {
    const [rekamMedis, uang] = halanganBatal({ status: "InService", catatan: TERISI, uangDiterima: 50_000 });
    expect(rekamMedis).toContain("Selesaikan Kunjungan");
    expect(uang).toBe("Pasien juga sudah membayar Rp50.000");
  });

  it.each(["Completed", "Cancelled"])("%s hanya menyebut statusnya", (status) => {
    expect(halanganBatal({ status, catatan: TERISI, uangDiterima: 50_000 })).toHaveLength(1);
  });
});
