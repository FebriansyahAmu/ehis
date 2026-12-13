import { describe, expect, it } from "vitest";
import {
  BENTUK_MAKANAN, JENIS_DIET, SISTEM_KEMKES, SISTEM_SNOMED, bolehMenulisGizi, hariAsupanRendahBeruntun, hitungImt,
  nadaAsupan, nilaiGlim, rataHarian, saranKebutuhan, selisihHari,
} from "./katalogGizi";
import { AsuhanGiziInput, AsupanInput, InstruksiDietInput } from "@/lib/schemas/gizi/giziNutrisi";

describe("katalog terkode SATUSEHAT", () => {
  it("tiap jenis diet & bentuk makanan punya kode dari sistem yang dikenal, key unik", () => {
    for (const d of [...JENIS_DIET, ...BENTUK_MAKANAN]) {
      expect([SISTEM_KEMKES, SISTEM_SNOMED]).toContain(d.kode.sistem);
      expect(d.kode.kode).toMatch(/^(OV\d{6}|\d{6,18})$/);
    }
    expect(new Set(JENIS_DIET.map((d) => d.key)).size).toBe(JENIS_DIET.length);
  });
});

describe("GLIM", () => {
  it("malnutrisi hanya bila ≥1 fenotip dan ≥1 etiologi", () => {
    expect(nilaiGlim(["bb_turun"], ["inflamasi"]).malnutrisi).toBe(true);
    expect(nilaiGlim(["bb_turun"], [])).toEqual({ malnutrisi: false, kurang: "Belum ada kriteria etiologi" });
    expect(nilaiGlim([], ["inflamasi"]).kurang).toBe("Belum ada kriteria fenotip");
    expect(nilaiGlim([], [])).toEqual({ malnutrisi: false, kurang: null });
  });
});

describe("hitung", () => {
  it("IMT satu desimal; input tak lengkap → null", () => {
    expect(hitungImt(68, 165)).toBe(25);
    expect(hitungImt(null, 165)).toBeNull();
  });
  it("saran kebutuhan 25–30 kkal & 1,0–1,5 g protein per kg", () => {
    expect(saranKebutuhan(60)).toEqual({ energi: [1500, 1800], protein: [60, 90] });
    expect(saranKebutuhan(0)).toBeNull();
  });
  it("selisih hari kalender", () => {
    expect(selisihHari("2026-12-31", "2027-01-01")).toBe(1);
  });
});

describe("asupan", () => {
  const c = (tanggal: string, waktu: "pagi" | "siang" | "malam" | "selingan_pagi", persen: number) => ({ tanggal, waktu, persen });
  it("rata-rata hanya makan utama", () => {
    const m = rataHarian([c("2026-12-10", "pagi", 50), c("2026-12-10", "siang", 100), c("2026-12-10", "selingan_pagi", 0)]);
    expect(m.get("2026-12-10")).toEqual({ rata: 75, tercatat: 2 });
  });
  it("nada asupan", () => {
    expect([nadaAsupan(80), nadaAsupan(60), nadaAsupan(25)]).toEqual(["cukup", "kurang", "buruk"]);
  });
  it("hari rendah beruntun berhenti di hari ≥50% atau hari bolong", () => {
    const m = rataHarian([
      c("2026-12-08", "pagi", 25), c("2026-12-10", "pagi", 25), c("2026-12-11", "pagi", 25), c("2026-12-12", "pagi", 0),
    ]);
    expect(hariAsupanRendahBeruntun(m)).toBe(3);
    const m2 = rataHarian([c("2026-12-11", "pagi", 25), c("2026-12-12", "pagi", 75)]);
    expect(hariAsupanRendahBeruntun(m2)).toBe(0);
  });
});

describe("peran", () => {
  it("dokter, tenaga gizi, superuser boleh; perawat tidak", () => {
    expect(bolehMenulisGizi(["Dokter"], false)).toBe(true);
    expect(bolehMenulisGizi(["Dietisien"], false)).toBe(true);
    expect(bolehMenulisGizi(["Perawat"], false)).toBe(false);
    expect(bolehMenulisGizi([], true)).toBe(true);
  });
});

describe("schema", () => {
  it("instruksi: puasa wajib alasan; oral wajib bentuk; enteral wajib formula", () => {
    expect(InstruksiDietInput.safeParse({ puasa: true }).success).toBe(false);
    expect(InstruksiDietInput.safeParse({ puasa: true, alasanPuasa: "Pra operasi" }).success).toBe(true);
    expect(InstruksiDietInput.safeParse({ jenisDiet: ["jantung"] }).success).toBe(false);
    expect(InstruksiDietInput.safeParse({ jenisDiet: ["jantung"], bentuk: "lunak" }).success).toBe(true);
    expect(InstruksiDietInput.safeParse({ rute: "enteral" }).success).toBe(false);
    expect(InstruksiDietInput.safeParse({ rute: "enteral", enteral: { jalur: "ngt", formula: "Standar", volumeMl: 200, frekuensi: 6 } }).success).toBe(true);
    expect(InstruksiDietInput.safeParse({ jenisDiet: ["tidak_ada"], bentuk: "biasa" }).success).toBe(false);
  });
  it("asuhan: diagnosis PES wajib; malnutrisi GLIM wajib derajat", () => {
    const dx = [{ masalah: "Asupan oral tidak adekuat", etiologi: "mual", tanda: "asupan 50%" }];
    expect(AsuhanGiziInput.safeParse({ diagnosis: [] }).success).toBe(false);
    expect(AsuhanGiziInput.safeParse({ diagnosis: dx }).success).toBe(true);
    expect(AsuhanGiziInput.safeParse({ diagnosis: dx, glimFenotip: ["bb_turun"], glimEtiologi: ["inflamasi"] }).success).toBe(false);
    expect(AsuhanGiziInput.safeParse({ diagnosis: dx, glimFenotip: ["bb_turun"], glimEtiologi: ["inflamasi"], keparahan: "sedang" }).success).toBe(true);
  });
  it("asupan: porsi harus titik skala Comstock", () => {
    expect(AsupanInput.safeParse({ tanggal: "2026-12-12", waktu: "pagi", persen: 75 }).success).toBe(true);
    expect(AsupanInput.safeParse({ tanggal: "2026-12-12", waktu: "pagi", persen: 60 }).success).toBe(false);
  });
});
