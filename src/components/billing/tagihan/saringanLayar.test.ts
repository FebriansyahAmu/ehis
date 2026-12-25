import { describe, expect, it } from "vitest";
import {
  LAYAR_AWAL, SARINGAN_AWAL, dariUrl, jumlahSaringan, keSaringanServer, keUrl, kunciSaringan, layarDariTautan, rentangPeriode,
  type SaringanLayar,
} from "./saringanLayar";

const KINI = new Date(2026, 11, 5, 9, 30);
const saringan = (patch: Partial<SaringanLayar>): SaringanLayar => ({ ...SARINGAN_AWAL, ...patch });

describe("rentangPeriode", () => {
  it("menghitung hari dari tanggal lokal, termasuk lintas bulan", () => {
    expect(rentangPeriode(saringan({ periode: "hari-ini" }), KINI)).toEqual({ dari: "2026-12-05", sampai: "2026-12-05" });
    expect(rentangPeriode(saringan({ periode: "7-hari" }), KINI)).toEqual({ dari: "2026-11-29", sampai: "2026-12-05" });
    expect(rentangPeriode(saringan({ periode: "bulan-ini" }), KINI)).toEqual({ dari: "2026-12-01", sampai: "2026-12-05" });
  });

  it("membiarkan salah satu ujung rentang kosong", () => {
    expect(rentangPeriode(saringan({ periode: "rentang", dari: "2026-10-01" }), KINI)).toEqual({ dari: "2026-10-01", sampai: undefined });
    expect(rentangPeriode(saringan({ dari: "2026-10-01" }), KINI)).toEqual({});
  });
});

describe("keSaringanServer", () => {
  it("tidak mengirim pilihan semua", () => {
    const dikirim = Object.values(keSaringanServer(SARINGAN_AWAL, "", KINI)).filter((nilai) => nilai !== undefined);
    expect(dikirim).toEqual([]);
  });

  it("mengirim kelas hanya untuk rawat inap", () => {
    expect(keSaringanServer(saringan({ unit: "RawatInap", kelas: "VIP" }), "budi", KINI)).toMatchObject({ q: "budi", unit: "RawatInap", kelas: "VIP" });
    expect(keSaringanServer(saringan({ unit: "IGD", kelas: "VIP" }), "", KINI).kelas).toBeUndefined();
  });
});

describe("alamat halaman", () => {
  it("bolak-balik tanpa kehilangan saringan", () => {
    const asal = saringan({ status: "belum-lunas", penjamin: "umum", unit: "RawatInap", kelas: "Kelas_2", periode: "rentang", dari: "2026-12-01", sampai: "2026-12-04" });
    const param = Object.fromEntries(Object.entries(keUrl(asal)).filter(([, nilai]) => nilai !== null)) as Record<string, string>;
    expect(dariUrl(param)).toEqual(asal);
  });

  it("mengabaikan nilai yang tidak dikenal dan membetulkan rentang terbalik", () => {
    expect(dariUrl({ status: "apa-saja", unit: "Gudang", periode: "rentang", dari: "2026-12-04", sampai: "2026-12-01" })).toEqual(
      saringan({ periode: "rentang", dari: "2026-12-04", sampai: "2026-12-04" }),
    );
    expect(dariUrl({ dari: "kemarin" })).toEqual(SARINGAN_AWAL);
  });

  it("menganggap alamat tanpa saringan sebagai tanpa tautan", () => {
    expect(dariUrl({})).toBeNull();
    expect(dariUrl({ lain: "1" })).toBeNull();
  });
});

describe("layarDariTautan", () => {
  const tautan = saringan({ status: "lunas" });

  it("memakai ingatan bila tidak ada tautan", () => {
    expect(layarDariTautan(null, LAYAR_AWAL)).toBeNull();
  });

  it("mempertahankan kata pencarian bila saringannya sama", () => {
    expect(layarDariTautan(tautan, { saringan: { ...tautan }, kata: "budi" })?.kata).toBe("budi");
  });

  it("mengosongkan kata pencarian bila saringannya berbeda", () => {
    expect(layarDariTautan(tautan, { saringan: SARINGAN_AWAL, kata: "budi" })).toEqual({ saringan: tautan, kata: "" });
    expect(layarDariTautan(tautan, null)).toEqual({ saringan: tautan, kata: "" });
  });
});

describe("jumlahSaringan", () => {
  it("menghitung rentang tanggal sebagai satu saringan", () => {
    expect(jumlahSaringan(SARINGAN_AWAL)).toBe(0);
    expect(jumlahSaringan(saringan({ status: "lunas", periode: "rentang", dari: "2026-12-01", sampai: "2026-12-02" }))).toBe(2);
  });

  it("tidak menghitung kelas di luar rawat inap", () => {
    expect(jumlahSaringan(saringan({ kelas: "VIP" }))).toBe(0);
  });
});

describe("kunciSaringan", () => {
  it("berbeda untuk setiap kata dan saringan", () => {
    const kunci = [kunciSaringan(SARINGAN_AWAL, ""), kunciSaringan(SARINGAN_AWAL, "a"), kunciSaringan(saringan({ unit: "IGD" }), "")];
    expect(new Set(kunci).size).toBe(3);
  });
});
