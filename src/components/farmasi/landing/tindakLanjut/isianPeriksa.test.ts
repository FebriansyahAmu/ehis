import { describe, expect, it } from "vitest";
import type { PengembalianItemDTO } from "@/lib/schemas/pengembalian/pengembalian";
import { akibatHitungan, galatHitungan, periksaAwal, susunPeriksa } from "./isianPeriksa";

const obat = { id: "a", satuan: "vial", jumlah: 6, kondisi: "Baik" } as PengembalianItemDTO;

describe("pemeriksaan obat kembali", () => {
  it("mulai dari jumlah yang ditulis ruangan", () => {
    expect(susunPeriksa(periksaAwal([obat]), undefined)).toEqual({ items: [{ id: "a", jumlah: 6, kondisi: "Baik" }], buktiSaksi: undefined });
  });

  it("menerima nol tetapi tidak menerima isian kosong atau berlebih", () => {
    expect(galatHitungan(obat, { jumlah: "0", kondisi: "Baik" })).toBeNull();
    expect(galatHitungan(obat, { jumlah: "", kondisi: "Baik" })).not.toBeNull();
    expect(galatHitungan(obat, { jumlah: "7", kondisi: "Baik" })).not.toBeNull();
  });

  it("menjelaskan akibatnya ke stok dan tagihan", () => {
    expect(akibatHitungan(obat, { jumlah: "5", kondisi: "Baik" })).toContain("tagihan berkurang");
    expect(akibatHitungan(obat, { jumlah: "5", kondisi: "Rusak" })).toContain("tagihan tetap");
    expect(akibatHitungan(obat, { jumlah: "0", kondisi: "Baik" })).toContain("Tidak ada yang diterima");
  });
});
