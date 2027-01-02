import { describe, expect, it } from "vitest";
import type { CpptEntryDTO } from "@/lib/schemas/cppt/cppt";
import { bagianCatatan } from "./IsiCatatan";
import { kirimanPerkembangan, periksaPerkembangan, PERKEMBANGAN_KOSONG, sisipkan } from "./isianPerkembangan";
import { ringkasanLembar } from "./ringkasanLembar";

const hari = { tercatat: true, masuk: 1500, keluar: 1200, iwl: 180, selisih: 120 };
const lembar = (isi: object = {}) => ({
  terkini: null, pantauTerakhir: null, cairan: { hari }, mulaiAt: "2027-01-01T00:00:00.000Z", akhirAt: "2027-01-02T00:00:00.000Z", ...isi,
}) as unknown as Parameters<typeof ringkasanLembar>[0];
const KINI = "2027-01-02T03:00:00.000Z";

describe("isian perkembangan", () => {
  it("minimal satu bagian terisi", () => {
    expect(periksaPerkembangan({ ...PERKEMBANGAN_KOSONG, objektif: "  " })).toHaveProperty("subjektif");
    expect(periksaPerkembangan({ ...PERKEMBANGAN_KOSONG, planning: "Turunkan FiO₂" })).toEqual({});
  });

  it("dikirim sebagai catatan SOAP tanpa bagian kosong", () => {
    expect(kirimanPerkembangan({ ...PERKEMBANGAN_KOSONG, asesmen: " Syok membaik " })).toMatchObject({ jenisCatatan: "SOAP", asesmen: "Syok membaik", subjektif: undefined });
  });

  it("ringkasan disisipkan tanpa menghapus tulisan dokter, dan tidak dua kali", () => {
    const sekali = sisipkan("Akral hangat", "TTV 06.00");
    expect(sekali).toBe("Akral hangat\nTTV 06.00");
    expect(sisipkan(sekali, "TTV 06.00")).toBe(sekali);
  });
});

describe("ringkasan lembar", () => {
  it("cairannya menyebut rentang lembar yang dibuka", () => {
    expect(ringkasanLembar(lembar(), KINI)).toContain("masuk 1.500 mL, keluar 1.200 mL, balans +120 mL (sudah dikurangi IWL 180 mL)");
  });

  it("kosong bila belum ada yang tercatat", () => {
    expect(ringkasanLembar(lembar({ cairan: { hari: { ...hari, tercatat: false } } }), KINI)).toBeNull();
  });
});

describe("isi catatan dokter", () => {
  const catatan = (isi: object) => ({ jenisCatatan: "SOAP", ...isi }) as CpptEntryDTO;

  it("hanya bagian yang terisi, dengan nama menurut jenisnya", () => {
    expect(bagianCatatan(catatan({ asesmen: "Syok membaik", planning: " " })).map(({ label }) => label)).toEqual(["Asesmen"]);
    expect(bagianCatatan(catatan({ jenisCatatan: "SBAR", subjektif: "TD turun", instruksi: "Cek laktat" })).map(({ label }) => label)).toEqual(["Situasi", "Instruksi"]);
  });
});
