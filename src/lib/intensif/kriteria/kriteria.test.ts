import { describe, expect, it } from "vitest";
import { KriteriaInput, SimpanDrafInput } from "@/lib/schemas/master/kriteriaIntensif";
import { ACUAN_KRITERIA } from "./acuan";
import { tulisBatas, usulkan, type Batas, type DataPasien, type Ukuran, type Usulan } from "./batas";
import { bedaVersi, daftarArah, perKelompok, type IsiKriteria, type Kriteria } from "./kriteria";
import { kriteriaTerpenuhi, perluAlasan, perluPrioritas } from "./penilaian";

const KINI = new Date("2026-12-31T04:00:00.000Z");
const NAPAS: Batas = { banding: "luar", parameter: "lajuNapas", nilai: 8, sampai: 30 };
const ukur = (nilai: Ukuran["nilai"], waktu: string | null = "2026-12-31T03:00:00.000Z") => ({ nilai, teks: String(nilai), waktu, asal: "Tanda vital" });
const kriteria = (id: string, isi: Partial<Kriteria> = {}): Kriteria => ({ id, kelompok: "Napas", teks: "Kriteria", batas: null, sumber: "", ...isi });

describe("batas kriteria", () => {
  it.each<[Batas, string]>([
    [NAPAS, "Laju napas < 8 atau > 30 x/menit"],
    [{ banding: "antara", parameter: "kalium", nilai: 2.5, sampai: 6 }, "Kalium 2,5–6 mEq/L"],
    [{ banding: "≤", parameter: "gcs", nilai: 8 }, "GCS ≤ 8"],
    [{ banding: "tidak", parameter: "ventilatorInvasif" }, "Tidak memakai ventilator invasif"],
  ])("ditulis dengan kata yang bisa dibaca", (batas, tulisan) => expect(tulisBatas(batas)).toBe(tulisan));

  it.each<[Batas, number | boolean, boolean]>([
    [NAPAS, 8, false], [NAPAS, 7, true], [NAPAS, 30, false], [NAPAS, 31, true],
    [{ ...NAPAS, banding: "antara" }, 8, true], [{ ...NAPAS, banding: "antara" }, 30, true], [{ ...NAPAS, banding: "antara" }, 31, false],
    [{ banding: "<", parameter: "rasioPf", nilai: 200 }, 200, false], [{ banding: "≤", parameter: "gcs", nilai: 8 }, 8, true],
    [{ banding: ">", parameter: "sistolik", nilai: 90 }, 90, false], [{ banding: "≥", parameter: "sistolik", nilai: 90 }, 90, true],
    [{ banding: "ada", parameter: "ventilator" }, true, true], [{ banding: "tidak", parameter: "ventilator" }, true, false],
    [{ banding: "tidak", parameter: "vasoaktif" }, false, true],
  ])("%o dengan nilai %s", (batas, nilai, cocok) => {
    expect(usulkan(batas, { [batas.parameter]: ukur(nilai) }, KINI)).toBe(cocok ? "terpenuhi" : "tidak");
  });

  it.each<[string, Batas, number, number, Usulan]>([
    ["laktat >10", { banding: ">", parameter: "laktat", nilai: 4 }, 10, Infinity, "terpenuhi"],
    ["laktat >2", { banding: ">", parameter: "laktat", nilai: 4 }, 2, Infinity, "tak-terbaca"],
    ["pH <6,8", { banding: "luar", parameter: "ph", nilai: 7.1, sampai: 7.7 }, 0, 6.8, "terpenuhi"],
    ["kalium >10 untuk rentang aman", { banding: "antara", parameter: "kalium", nilai: 2.5, sampai: 6 }, 10, Infinity, "tidak"],
    ["kalium yang melewati seluruh rentang", { banding: "luar", parameter: "kalium", nilai: 2.5, sampai: 6 }, 1, 8, "tak-terbaca"],
  ])("membaca hasil di luar jangkauan alat: %s", (_nama, batas, min, max, usulan) => {
    expect(usulkan(batas, { [batas.parameter]: ukur({ min, max }) }, KINI)).toBe(usulan);
  });

  it("tidak mengusulkan apa pun dari data yang tidak ada, tidak terbaca, atau lebih dari 24 jam", () => {
    const usul = (data: DataPasien) => usulkan(NAPAS, data, KINI);
    expect(usul({})).toBe("tanpa-data");
    expect(usul({ lajuNapas: ukur(null) })).toBe("tak-terbaca");
    expect(usul({ lajuNapas: ukur(40, "2026-12-30T04:00:00.000Z") })).toBe("terpenuhi");
    expect(usul({ lajuNapas: ukur(40, "2026-12-30T03:59:59.000Z") })).toBe("lama");
  });
});

describe("keputusan penilaian", () => {
  it("masuk cukup satu kriteria, keluar harus semuanya", () => {
    expect(kriteriaTerpenuhi("Masuk", { jumlah: 14, terpenuhi: 1 })).toBe(true);
    expect(kriteriaTerpenuhi("Masuk", { jumlah: 14, terpenuhi: 0 })).toBe(false);
    expect(kriteriaTerpenuhi("Keluar", { jumlah: 9, terpenuhi: 8 })).toBe(false);
    expect(kriteriaTerpenuhi("Keluar", { jumlah: 9, terpenuhi: 9 })).toBe(true);
    expect(kriteriaTerpenuhi("Keluar", { jumlah: 0, terpenuhi: 0 })).toBe(false);
  });

  it("alasan diminta bila keputusannya berbeda, prioritas hanya saat masuk", () => {
    expect(perluAlasan("Masuk", { jumlah: 3, terpenuhi: 0 }, true)).toBe(true);
    expect(perluAlasan("Keluar", { jumlah: 3, terpenuhi: 3 }, true)).toBe(false);
    expect(perluPrioritas("Masuk", true)).toBe(true);
    expect(perluPrioritas("Masuk", false)).toBe(false);
    expect(perluPrioritas("Keluar", true)).toBe(false);
  });
});

describe("isi kriteria", () => {
  it.each(Object.entries(ACUAN_KRITERIA))("acuan %s lolos pemeriksaan yang sama dengan isian petugas", (_jenis, acuan) => {
    expect(SimpanDrafInput.parse({ ...acuan, expectedVersion: 0 })).toMatchObject(acuan);
  });

  it("menolak batas yang terbalik dan parameter yang tidak sesuai", () => {
    expect(KriteriaInput.safeParse(kriteria("a", { batas: { ...NAPAS, sampai: 8 } })).success).toBe(false);
    expect(KriteriaInput.safeParse(kriteria("a", { batas: { banding: "<", parameter: "ventilator", nilai: 1 } as never })).success).toBe(false);
    expect(KriteriaInput.safeParse(kriteria("a", { batas: NAPAS })).success).toBe(true);
  });

  it("menolak kriteria kembar dalam satu daftar", () => {
    expect(SimpanDrafInput.safeParse({ masuk: [kriteria("a"), kriteria("a")], keluar: [], expectedVersion: 0 }).success).toBe(false);
    expect(SimpanDrafInput.safeParse({ masuk: [kriteria("a")], keluar: [kriteria("a")], expectedVersion: 0 }).success).toBe(true);
  });

  it("dikelompokkan menurut urutan tetap dan kelompok kosong tidak ikut", () => {
    const daftar = [kriteria("a", { kelompok: "Umum" }), kriteria("b"), kriteria("c", { kelompok: "Umum" })];
    expect(perKelompok(daftar).map(({ kelompok, isi }) => [kelompok, isi.map((k) => k.id)])).toEqual([["Napas", ["b"]], ["Umum", ["a", "c"]]]);
    expect(daftarArah({ masuk: ["m"], keluar: ["k"] }, "Keluar")).toEqual(["k"]);
  });

  it("menghitung perubahan terhadap versi yang berlaku", () => {
    const lama: IsiKriteria = { masuk: [kriteria("a"), kriteria("b")], keluar: [kriteria("a")] };
    const baru: IsiKriteria = { masuk: [kriteria("a", { teks: "Diganti" }), kriteria("c")], keluar: [kriteria("a")] };
    expect(bedaVersi(lama, baru)).toEqual({ ditambah: 1, diubah: 1, dihapus: 1 });
    expect(bedaVersi(lama, lama)).toEqual({ ditambah: 0, diubah: 0, dihapus: 0 });
  });
});
