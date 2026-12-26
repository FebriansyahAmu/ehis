import { describe, expect, it } from "vitest";
import type { CatatanKlinisDTO, LanjutanKlinisInput } from "@/lib/schemas/farmasi/klinis";
import { galatWaktu, halanganCatat, perluTindakLanjut, posisiNilai, tulisTarget } from "./aturan";

const WAKTU = "2026-12-26T01:00:00.000Z";

const catatan = (jenis: CatatanKlinisDTO["jenis"], ...lanjutan: object[]) => ({
  jenis,
  lanjutan: lanjutan.map((data, i) => ({ id: `l${i}`, waktu: WAKTU, oleh: "Apt. Sari", milikSaya: true, data: data as LanjutanKlinisInput })),
}) as unknown as CatatanKlinisDTO;

describe("posisiNilai", () => {
  const target = { bawah: 3.5, atas: 5 };

  it.each([
    ["3,4", "di bawah"],
    ["3.5", "dalam target"],
    ["5", "dalam target"],
    ["5,1", "di atas"],
    [">10", "di atas"],
    ["<2", "di bawah"],
  ])("menilai %s", (nilai, posisi) => expect(posisiNilai(nilai, target)).toBe(posisi));

  it("tidak menilai tulisan atau parameter tanpa batas", () => {
    expect(posisiNilai("membaik", target)).toBeNull();
    expect(posisiNilai("4", { bawah: null, atas: null })).toBeNull();
  });

  it("menilai dengan satu batas saja", () => {
    expect(posisiNilai("70", { bawah: 65, atas: null })).toBe("dalam target");
    expect(posisiNilai("60", { bawah: 65, atas: null })).toBe("di bawah");
  });
});

describe("tulisTarget", () => {
  it("menulis rentang, satu batas, dan tanpa batas", () => {
    expect(tulisTarget({ bawah: 3.5, atas: 5, satuan: "mmol/L" })).toBe("3,5–5 mmol/L");
    expect(tulisTarget({ bawah: 65, atas: null, satuan: "mmHg" })).toBe("minimal 65 mmHg");
    expect(tulisTarget({ bawah: null, atas: 2, satuan: "" })).toBe("maksimal 2");
    expect(tulisTarget({ bawah: null, atas: null, satuan: "" })).toBe("Tanpa batas angka");
  });
});

describe("perluTindakLanjut", () => {
  it("pemantauan berjalan sampai diakhiri", () => {
    expect(perluTindakLanjut(catatan("Pemantauan", { jenis: "Hasil" }))).toBe(true);
    expect(perluTindakLanjut(catatan("Pemantauan", { jenis: "Hasil" }, { jenis: "Selesai" }))).toBe(false);
  });

  it("efek samping menunggu sampai dilaporkan", () => {
    expect(perluTindakLanjut(catatan("EfekSamping", { jenis: "Perkembangan" }))).toBe(true);
    expect(perluTindakLanjut(catatan("EfekSamping", { jenis: "Pelaporan" }))).toBe(false);
  });

  it("masalah mengikuti tanggapan terakhir", () => {
    expect(perluTindakLanjut(catatan("Masalah"))).toBe(true);
    expect(perluTindakLanjut(catatan("Masalah", { jenis: "Tanggapan", hasil: "Belum diketahui" }))).toBe(true);
    expect(perluTindakLanjut(catatan("Masalah", { jenis: "Tanggapan", hasil: "Belum diketahui" }, { jenis: "Tanggapan", hasil: "Teratasi" }))).toBe(false);
  });
});

describe("halanganCatat", () => {
  const selesai = { status: "Completed", lockedAt: new Date(WAKTU) };

  it("efek samping tetap bisa dicatat sesudah pasien pulang, yang lain tidak", () => {
    expect(halanganCatat("EfekSamping", selesai)).toBeNull();
    expect(halanganCatat("Pemantauan", selesai)).toContain("terkunci");
    expect(halanganCatat("Masalah", selesai)).toContain("terkunci");
  });

  it("kunjungan yang dibatalkan menolak semuanya", () => {
    expect(halanganCatat("EfekSamping", { status: "Cancelled", lockedAt: null })).toContain("dibatalkan");
  });
});

describe("galatWaktu", () => {
  const kini = new Date("2026-12-26T02:00:30.000Z");
  const datang = { pada: new Date("2026-12-26T01:00:45.000Z"), sebutan: "pasien datang" };

  it("menolak waktu yang belum terjadi dan yang terlalu awal", () => {
    expect(galatWaktu(new Date("2026-12-26T02:10:00.000Z"), kini, null)).toBe("Waktunya belum terjadi");
    expect(galatWaktu(new Date("2026-12-26T00:59:00.000Z"), kini, datang)).toBe("Waktunya sebelum pasien datang");
  });

  it("menerima menit yang sama dengan waktu datang", () => {
    expect(galatWaktu(new Date("2026-12-26T01:00:00.000Z"), kini, datang)).toBeNull();
    expect(galatWaktu(new Date("2020-01-01T00:00:00.000Z"), kini, null)).toBeNull();
  });
});
