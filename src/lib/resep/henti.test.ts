import { describe, expect, it } from "vitest";
import { kategoriGolongan, narkotikaPsikotropika } from "@/lib/obat/golongan";
import { dipakaiPasien, halanganHenti, labelHenti } from "./henti";
import { hariKe, kodeGanda, lewatDurasi } from "./obatBerjalan";

const HARI = 1440;

describe("menghentikan obat", () => {
  const rawat = { unit: "RawatInap", isObatPulang: false, status: "Selesai" };

  it.each(["Menunggu", "Diterima", "Ditelaah", "Siap Diserahkan", "Selesai"])("bisa saat resepnya %s", (status) => {
    expect(halanganHenti({ ...rawat, status })).toBeNull();
  });

  it("ditolak bila resepnya tidak berlaku, obat pulang, atau bukan rawat inap", () => {
    expect(halanganHenti({ ...rawat, status: "Dikembalikan" })).toContain("tidak berlaku");
    expect(halanganHenti({ ...rawat, status: "Dibatalkan" })).toContain("tidak berlaku");
    expect(halanganHenti({ ...rawat, isObatPulang: true })).toContain("Obat pulang");
    expect(halanganHenti({ ...rawat, unit: "RawatJalan" })).toContain("rawat inap");
  });

  it("alasan yang tidak dikenal tetap ditampilkan apa adanya", () => {
    expect(labelHenti("Alergi")).toBe("Alergi");
    expect(labelHenti("Lama")).toBe("Lama");
    expect(labelHenti(null)).toBe("");
  });
});

describe("obat yang dipakai pasien", () => {
  const henti = (sebelumSerah: boolean) => ({ henti: { sebelumSerah } });

  it("obat yang tidak pernah sampai ke pasien tidak masuk riwayat", () => {
    expect(dipakaiPasien("Selesai", { henti: null })).toBe(true);
    expect(dipakaiPasien("Selesai", henti(false))).toBe(true);
    expect(dipakaiPasien("Selesai", henti(true))).toBe(false);
    expect(dipakaiPasien("Dikembalikan", { henti: null })).toBe(false);
    expect(dipakaiPasien("Dibatalkan", { henti: null })).toBe(false);
  });

  it("dosis dari troli membuatnya tetap masuk walau Farmasi belum menyerahkan", () => {
    expect(dipakaiPasien("Dibatalkan", { ...henti(true), diberikan: true })).toBe(true);
    expect(dipakaiPasien("Dikembalikan", { henti: null, diberikan: true })).toBe(true);
  });
});

describe("obat berjalan", () => {
  it("lewat durasi sesudah hari terakhirnya selesai", () => {
    expect(lewatDurasi(3 * HARI - 1, 3)).toBe(false);
    expect(lewatDurasi(3 * HARI, 3)).toBe(true);
    expect(lewatDurasi(90 * HARI, 0)).toBe(false);
    expect([hariKe(-5), hariKe(0), hariKe(HARI - 1), hariKe(HARI)]).toEqual([1, 1, 1, 2]);
  });

  it("obat yang sama di dua resep ditandai, obat tanpa kode tidak", () => {
    const obat = ["A", "B", "A", "", ""].map((kodeObat) => ({ kodeObat }));
    expect([...kodeGanda(obat)]).toEqual(["A"]);
  });
});

describe("golongan obat", () => {
  it("narkotika dan psikotropika dibaca dari golongan di master Obat", () => {
    expect(kategoriGolongan("Narkotika_II")).toBe("Narkotika");
    expect(kategoriGolongan("Psikotropika_IV")).toBe("Psikotropika");
    expect(kategoriGolongan("Keras_G")).toBe("Reguler");
    expect(kategoriGolongan(null)).toBe("Reguler");
    expect(["Narkotika", "Psikotropika", "Reguler"].map(narkotikaPsikotropika)).toEqual([true, true, false]);
  });
});
