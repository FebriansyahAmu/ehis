import { describe, expect, it } from "vitest";
import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import {
  KONTROL_KOSONG, PILIHAN_MANUAL, bacaKontrol, daftarRanap, galatKontrol, pilihanOtomatis, type Ranap,
} from "./isianRujukan";

const DX_A = { code: "I50", name: "Gagal jantung" };
const DX_B = { code: "J18", name: "Pneumonia" };
const DX_UTAMA_A = { code: "I50.0", name: "Gagal jantung kongestif" };

const ranap = (id: string, sebagian: Partial<Ranap> = {}): Ranap => ({
  id, noSep: `0301R00101${id}`, masuk: "2026-12-01T01:00:00Z", pulang: "2026-12-05T01:00:00Z", kelas: null, dxMasuk: null,
  dirawat: false, ...sebagian,
});

const kunjungan = (id: string, sebagian: Partial<Record<keyof KunjunganListItemDTO, unknown>> = {}) =>
  ({
    id, unit: "RawatInap", status: "Completed", waktuKunjungan: "2026-12-01T01:00:00Z", selesaiAt: "2026-12-05T01:00:00Z",
    kelas: "Kelas_1", kodeIcdMasuk: "I50", diagnosaMasuk: null, sep: { noSep: `SEP${id}` }, ...sebagian,
  }) as unknown as KunjunganListItemDTO;

describe("daftarRanap", () => {
  it("hanya memuat rawat inap ber-SEP selain kunjungan ini, terbaru di atas", () => {
    const hasil = daftarRanap(
      [
        kunjungan("lama", { selesaiAt: "2026-11-01T01:00:00Z" }),
        kunjungan("baru"),
        kunjungan("ini"),
        kunjungan("batal", { status: "Cancelled" }),
        kunjungan("tanpa-sep", { sep: null }),
        kunjungan("poli", { unit: "RawatJalan" }),
      ],
      "ini",
    );
    expect(hasil.map((r) => r.id)).toEqual(["baru", "lama"]);
    expect(hasil[0]).toMatchObject({ noSep: "SEPbaru", kelas: "Kelas 1", dxMasuk: { code: "I50", name: "I50" } });
  });
});

describe("pilihanOtomatis", () => {
  const list = [ranap("A", { dirawat: true }), ranap("B"), ranap("C")];

  it("mendahulukan SEP yang sudah tertaut, lalu episode terbaru yang sudah pulang", () => {
    expect(pilihanOtomatis(list, list[2].noSep)).toBe("C");
    expect(pilihanOtomatis(list, null)).toBe("B");
  });

  it("meminta No. SEP diketik hanya bila pasien belum pernah dirawat", () => {
    expect(pilihanOtomatis([], null)).toBe(PILIHAN_MANUAL);
    expect(pilihanOtomatis([list[0]], null)).toBe("");
  });

  it("membuka lagi No. SEP yang diketik dan sudah tertaut, sampai petugas menggantinya", () => {
    expect(pilihanOtomatis(list, "0301R0010126V000999")).toBe(PILIHAN_MANUAL);
    const baca = (isian: object) => bacaKontrol({ ...KONTROL_KOSONG, ...isian }, list, PILIHAN_MANUAL, "0301R0010126V000999", {}).noSep;
    expect(baca({})).toBe("0301R0010126V000999");
    expect(baca({ manual: "" })).toBe("");
    expect(baca({ pilihan: "B" })).toBe(list[1].noSep);
  });
});

describe("bacaKontrol", () => {
  const list = [ranap("A", { dxMasuk: DX_A }), ranap("B", { dxMasuk: DX_B })];

  it("mengikutkan diagnosa ke episode yang dipilih selama petugas belum memilih sendiri", () => {
    const utama = { A: DX_UTAMA_A, B: null };
    expect(bacaKontrol(KONTROL_KOSONG, list, "A", null, utama).diagnosa).toEqual(DX_UTAMA_A);
    expect(bacaKontrol({ ...KONTROL_KOSONG, pilihan: "B" }, list, "A", null, utama).diagnosa).toEqual(DX_B);
    expect(bacaKontrol({ ...KONTROL_KOSONG, pilihan: PILIHAN_MANUAL }, list, "A", null, utama).diagnosa).toBeNull();
  });

  it("mempertahankan diagnosa pilihan petugas, termasuk yang dikosongkan", () => {
    expect(bacaKontrol({ ...KONTROL_KOSONG, pilihan: "B", diagnosa: DX_A }, list, "A", null, {}).diagnosa).toEqual(DX_A);
    expect(bacaKontrol({ ...KONTROL_KOSONG, diagnosa: null }, list, "A", null, {}).diagnosa).toBeNull();
  });
});

describe("galatKontrol", () => {
  const baca = (sebagian: object, otomatis = PILIHAN_MANUAL) => galatKontrol(bacaKontrol({ ...KONTROL_KOSONG, ...sebagian }, [], otomatis, null, {}));

  it("memeriksa No. SEP yang diketik dan diagnosa", () => {
    expect(baca({})).toEqual({ sep: "Isi No. SEP rawat inap.", dx: "Pilih diagnosa kontrol (ICD-10)." });
    expect(baca({ manual: "03-01", diagnosa: DX_A }).sep).toContain("10–30");
    expect(baca({ manual: "0301r0010126v000123", diagnosa: DX_A })).toEqual({ sep: undefined, dx: undefined });
    expect(baca({ diagnosa: DX_A }, "").sep).toBe("Pilih SEP rawat inap.");
  });
});
