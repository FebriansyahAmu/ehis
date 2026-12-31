import { describe, expect, it } from "vitest";
import type { TerapiLike } from "./aturanTerapi";
import { namaTerapi, terapiBerjalan } from "./namaTerapi";

const mulai = (data: Record<string, unknown>) => ({ jenis: "Mulai" as const, waktu: "2027-01-01T01:00:00.000Z", data });
const terapi = (jenis: TerapiLike["jenis"], instruksi: Record<string, unknown>, catatan: TerapiLike["catatan"] = []): TerapiLike => ({ jenis, status: "Aktif", instruksi, catatan });

describe("namaTerapi", () => {
  it("memakai kecepatan dan alat yang terakhir dicatat, bukan yang diinstruksikan", () => {
    expect(namaTerapi(terapi("Cairan", { cairan: "NaCl_09", mlPerJam: 80 }, [mulai({ mlPerJam: 41.7 })]))).toBe("NaCl 0,9% 41,7 ml/jam");
    expect(namaTerapi(terapi("Oksigen", { alat: "HFNC", flow: 40 }, [mulai({ alat: "Nasal_Kanul", flow: 3 })]))).toBe("Nasal kanul 3 L/menit");
  });

  it("menyebut kantong transfusi yang sedang diberikan", () => {
    expect(namaTerapi(terapi("Transfusi", { komponen: "PRC" }, [mulai({ kantongKe: 1 })]))).toMatch(/^Transfusi .+, kantong ke-1$/);
  });
});

describe("terapiBerjalan", () => {
  it("hanya terapi yang sudah dimulai dan belum dilepas", () => {
    const lepas = { jenis: "Lepas" as const, waktu: "2027-01-01T05:00:00.000Z", data: {} };
    const cairan = (...catatan: TerapiLike["catatan"]) => terapi("Cairan", { cairan: "NaCl_09" }, catatan);
    expect([cairan(mulai({})), cairan(), cairan(mulai({}), lepas), { ...cairan(mulai({})), status: "Selesai" as const }].map(terapiBerjalan)).toEqual([true, false, false, false]);
  });
});
