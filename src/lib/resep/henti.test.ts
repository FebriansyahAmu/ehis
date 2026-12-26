import { describe, expect, it } from "vitest";
import { kategoriGolongan, narkotikaPsikotropika } from "@/lib/obat/golongan";
import { dipakaiPasien, halanganHenti, labelHenti } from "./henti";
import { batasDurasi, berhentiOtomatis, BERHENTI_BAWAAN, hariKe, kodeGanda, perpanjang, tahapDurasi } from "./obatBerjalan";

const HARI = 1440;
const SEHARI_MS = HARI * 60_000;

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
  const dipesan = new Date("2026-12-20T01:00:00Z");
  const sesudah = (hari: number) => new Date(dipesan.getTime() + hari * SEHARI_MS);

  it("batasnya hari terakhir durasi, atau perpanjangan terakhir dari dokter", () => {
    expect(batasDurasi(dipesan, 3)).toEqual(sesudah(3));
    expect(batasDurasi(dipesan, 3, sesudah(7))).toEqual(sesudah(7));
    expect(batasDurasi(dipesan, 0)).toBeNull();
    expect(perpanjang(sesudah(3), 2, sesudah(1))).toEqual(sesudah(5));
    expect(perpanjang(sesudah(3), 2, sesudah(6))).toEqual(sesudah(8));
  });

  it("diberi tahu sehari sebelum batasnya, lalu lewat", () => {
    const batas = sesudah(3).toISOString();
    const tahap = (hari: number) => tahapDurasi(batas, sesudah(hari).getTime());
    expect([tahap(1.9), tahap(2), tahap(3)]).toEqual(["berjalan", "segera", "lewat"]);
    expect(tahapDurasi(null, Date.now())).toBe("berjalan");
  });

  it("kebijakan bawaan menghentikan antibiotik, narkotika, dan psikotropika", () => {
    const berhenti = (kategori: string, kelompok?: string, isHAM = false) => berhentiOtomatis({ kategori, kelompok, isHAM }, BERHENTI_BAWAAN);
    expect([berhenti("Reguler", "Antibiotik"), berhenti("Narkotika"), berhenti("Psikotropika")]).toEqual([true, true, true]);
    expect([berhenti("Reguler", "Kardiovaskular"), berhenti("Reguler", undefined, true)]).toEqual([false, false]);
    expect(berhentiOtomatis({ kategori: "Reguler", isHAM: true }, ["HighAlert"])).toBe(true);
  });

  it("hari pertama dihitung sebagai hari ke-1", () => {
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
