import { describe, expect, it } from "vitest";
import { galatTransisi, masaPemberian, pemberian, sorotan, type TerapiLike } from "./aturanTerapi";
import { galatAlatO2, galatGolongan, tetesPerMenit } from "./katalogTerapi";
import { parseDataCatatan, parseInstruksi } from "@/lib/schemas/terapi/terapi";

const jam = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 20, h, m));

const transfusi = (catatan: TerapiLike["catatan"] = []): TerapiLike => ({
  jenis: "Transfusi",
  status: "Aktif",
  instruksi: { komponen: "PRC", golAbo: "A", rhesus: "Positif", jumlahKantong: 2, menitPerKantong: 120 },
  catatan,
});

describe("pemberian & transisi", () => {
  it("masa pemberian: tiap Mulai membuka, Lepas menutup yang sedang berjalan", () => {
    const catatan = [
      { jenis: "Mulai", waktu: jam(5) }, { jenis: "Lepas", waktu: jam(3) }, { jenis: "Observasi", waktu: jam(2) }, { jenis: "Mulai", waktu: jam(1) },
    ] as const;
    expect(masaPemberian(catatan)).toEqual([{ mulaiAt: jam(1), lepasAt: jam(3) }, { mulaiAt: jam(5), lepasAt: null }]);
  });
  it("Mulai membuka, Lepas/Reaksi menutup", () => {
    expect(pemberian([{ jenis: "Mulai", waktu: jam(8), data: {} }]).berjalan).toBe(true);
    expect(pemberian([{ jenis: "Mulai", waktu: jam(8), data: {} }, { jenis: "Reaksi", waktu: jam(8, 10), data: {} }]).berjalan).toBe(false);
  });
  it("menolak observasi tanpa pemberian berjalan & mulai ganda", () => {
    expect(galatTransisi(transfusi(), "Observasi", jam(9))).toMatch(/Belum ada pemberian/);
    expect(galatTransisi(transfusi([{ jenis: "Mulai", waktu: jam(8), data: {} }]), "Mulai", jam(9))).toMatch(/masih berjalan/);
  });
  it("menolak kantong melebihi instruksi & jam mundur", () => {
    const dua = transfusi([
      { jenis: "Mulai", waktu: jam(8), data: {} }, { jenis: "Lepas", waktu: jam(10), data: {} },
      { jenis: "Mulai", waktu: jam(10, 30), data: {} }, { jenis: "Lepas", waktu: jam(12), data: {} },
    ]);
    expect(galatTransisi(dua, "Mulai", jam(13))).toMatch(/2 kantong/);
    expect(galatTransisi(transfusi([{ jenis: "Mulai", waktu: jam(8), data: {} }]), "Lepas", jam(7))).toMatch(/lebih awal/);
  });
});

describe("sorotan", () => {
  it("transfusi: observasi 15 menit & batas 4 jam", () => {
    const t = transfusi([{ jenis: "Mulai", waktu: jam(8), data: {} }]);
    expect(sorotan(t, jam(8, 20)).map((s) => s.pesan)).toContain("Observasi 15 menit pertama belum dicatat");
    expect(sorotan(t, jam(12, 1)).some((s) => s.tingkat === "kritis" && /4 jam/.test(s.pesan))).toBe(true);
  });
  it("oksigen: SpO2 di bawah target & hiperoksia kelompok 88–92", () => {
    const o2 = (spo2: number, target: string): TerapiLike => ({
      jenis: "Oksigen", status: "Aktif", instruksi: { target, alat: "Nasal_Kanul", flow: 2 },
      catatan: [{ jenis: "Mulai", waktu: jam(8), data: { alat: "Nasal_Kanul", flow: 2, spo2 } }],
    });
    expect(sorotan(o2(90, "94-98"), jam(9))[0].tingkat).toBe("kritis");
    expect(sorotan(o2(96, "88-92"), jam(9))[0].pesan).toMatch(/di atas target/);
    expect(sorotan(o2(100, "94-98"), jam(9))).toEqual([]);
  });
  it("cairan: VIP ≥ 2 kritis", () => {
    const c: TerapiLike = {
      jenis: "Cairan", status: "Aktif", instruksi: { volumeMl: 500, mlPerJam: 100 },
      catatan: [{ jenis: "Mulai", waktu: jam(8), data: { kolfKe: 1, mlPerJam: 100 } }, { jenis: "Observasi", waktu: jam(9), data: { skorVip: 2 } }],
    };
    expect(sorotan(c, jam(9, 30)).some((s) => s.tingkat === "kritis")).toBe(true);
  });
});

describe("katalog", () => {
  it("tetes per menit makro/mikro", () => {
    expect(tetesPerMenit(100, "Makro")).toBe(33);
    expect(tetesPerMenit(100, "Mikro")).toBe(100);
    expect(tetesPerMenit(100, "Pompa")).toBeNull();
  });
  it("batas alat oksigen & Venturi", () => {
    expect(galatAlatO2("Nasal_Kanul", 8, null)).toMatch(/0.5–6/);
    expect(galatAlatO2("Venturi", 2, 28)).toMatch(/minimal 4/);
    expect(galatAlatO2("HFNC", 40, 50)).toBeNull();
  });
  it("kecocokan golongan sel darah & plasma", () => {
    expect(galatGolongan("PRC", { golAbo: "A", rhesus: "Positif" }, { golAbo: "O", rhesus: "Negatif" })).toBeNull();
    expect(galatGolongan("PRC", { golAbo: "O", rhesus: "Positif" }, { golAbo: "A", rhesus: "Positif" })).toMatch(/tidak kompatibel/);
    expect(galatGolongan("FFP", { golAbo: "O", rhesus: "Positif" }, { golAbo: "AB", rhesus: "Positif" })).toBeNull();
    expect(galatGolongan("FFP", { golAbo: "AB", rhesus: "Positif" }, { golAbo: "O", rhesus: "Positif" })).toMatch(/tidak kompatibel/);
  });
});

describe("skema", () => {
  it("transfusi mulai wajib cek ganda", () => {
    const r = parseDataCatatan("Transfusi", "Mulai", { kantongKe: 1, nomorKantong: "X1", golAbo: "A", rhesus: "Positif", kedaluwarsa: "2026-12-30", ttv: {} });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.galat.identitasCocok).toBeTruthy();
  });
  it("reaksi wajib menghentikan transfusi", () => {
    const r = parseDataCatatan("Transfusi", "Reaksi", { gejala: ["Demam_Menggigil"], tindakan: [] });
    expect(r.ok).toBe(false);
  });
  it("instruksi cairan lainnya wajib nama", () => {
    const r = parseInstruksi("Cairan", { tujuan: "Rumatan", cairan: "Lainnya", volumeMl: 500, jumlahKolf: 1, mlPerJam: 80, alir: "Makro", akses: "Perifer" });
    expect(r.ok).toBe(false);
  });
});
