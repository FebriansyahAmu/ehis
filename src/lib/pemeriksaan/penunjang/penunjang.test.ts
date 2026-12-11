import { describe, expect, it } from "vitest";
import { ambangElevasi, kategoriAksis, qtc, FORM_EKG } from "./ekg";
import { derajatZ, responsBd } from "./spirometri";
import { derajatWho, jenisGangguan } from "./audiometri";
import { estimasiRap, kategoriLvef } from "./ekokardiografi";
import { metsBruce, risikoDuke, skorDuke } from "./treadmill";
import { evaluasi, formUntuk, validasiIsian, FORM_PENUNJANG } from "./index";

describe("EKG", () => {
  it("QTc Bazett & Fridericia (HR 60 → RR 1 dtk = QT)", () => {
    expect(qtc(400, 60)).toEqual({ bazett: 400, fridericia: 400 });
    const q = qtc(360, 100)!; // RR 0,6 dtk
    expect(q.bazett).toBe(465);
    expect(q.fridericia).toBe(427);
  });

  it("kategori aksis", () => {
    expect(kategoriAksis(60).label).toBe("Normal");
    expect(kategoriAksis(-30).label).toBe("Normal");
    expect(kategoriAksis(-45).label).toBe("Deviasi kiri");
    expect(kategoriAksis(120).label).toBe("Deviasi kanan");
    expect(kategoriAksis(-120).label).toBe("Deviasi ekstrem");
  });

  it("ambang elevasi ST UDMI-4", () => {
    expect(ambangElevasi(["II", "III"], {})).toBe(1);
    expect(ambangElevasi(["V2", "V3"], { jk: "L", umur: 55 })).toBe(2);
    expect(ambangElevasi(["V2", "V3"], { jk: "L", umur: 30 })).toBe(2.5);
    expect(ambangElevasi(["V2", "V3"], { jk: "P", umur: 30 })).toBe(1.5);
    expect(ambangElevasi(["V7", "V8"], {})).toBe(0.5);
  });

  it("STEMI inferior → turunan kritis & kategori abnormal", () => {
    const { isian } = validasiIsian(FORM_EKG, { irama: "sinus", hr: 80, st: "elevasi", st_sadapan: ["II", "III", "aVF"], st_mm: 2 });
    const e = evaluasi(FORM_EKG, isian, { jk: "L", umur: 60 });
    expect(e.turunan.find((t) => t.label === "Elevasi ST")?.nada).toBe("kritis");
    expect(e.kategori).toBe("abnormal");
    expect(e.narasi).toContain("inferior");
  });

  it("EKG normal → kategori normal", () => {
    const { isian } = validasiIsian(FORM_EKG, { irama: "sinus", regularitas: "reguler", hr: 75, pr: 160, qrs: 90, qt: 380, aksis: 45, st: "isoelektrik", gel_t: ["normal"] });
    expect(evaluasi(FORM_EKG, isian, { jk: "P", umur: 40 }).kategori).toBe("normal");
  });

  it("AV blok total (Stokes-Adams) → kritis; narasi tanpa kata ganda & singkatan utuh", () => {
    const { isian } = validasiIsian(FORM_EKG, {
      irama: "idioventrikular", regularitas: "reguler", hr: 34, gel_p: "normal", qrs: 148, qt: 520, aksis: -60,
      st: "isoelektrik", gel_t: ["inversi"], konduksi: ["avb3"],
    });
    const e = evaluasi(FORM_EKG, isian, { jk: "L", umur: 72 });
    expect(e.turunan.find((t) => t.label === "Konduksi")?.nada).toBe("kritis");
    expect(e.turunan.find((t) => t.label === "QTc")?.nilai).toBe("391 ms (Bazett) · 430 ms (Fridericia)");
    expect(e.kategori).toBe("abnormal");
    expect(e.narasi).toContain("Irama idioventrikular");
    expect(e.narasi).not.toContain("irama irama");
    expect(e.narasi).toContain("AV blok total");
  });
});

describe("Spirometri", () => {
  it("respons bronkodilator ERS/ATS 2022 (% nilai prediksi)", () => {
    expect(responsBd(2.0, 2.4, 3.5)).toBeCloseTo(11.43, 1);
  });
  it("derajat z-score", () => {
    expect(derajatZ(-1)).toBe("normal");
    expect(derajatZ(-2)).toBe("ringan");
    expect(derajatZ(-3)).toBe("sedang");
    expect(derajatZ(-4.5)).toBe("berat");
  });
});

describe("Audiometri", () => {
  it("derajat WHO 2021", () => {
    expect(derajatWho(15).label).toBe("Normal");
    expect(derajatWho(20).label).toBe("Ringan");
    expect(derajatWho(40).label).toBe("Sedang");
    expect(derajatWho(70).label).toBe("Berat");
    expect(derajatWho(95).label).toBe("Total");
  });
  it("jenis gangguan dari air-bone gap", () => {
    const d = { ac_ka_500: 45, ac_ka_1000: 45, ac_ka_2000: 45, ac_ka_4000: 45, bc_ka_500: 10, bc_ka_1000: 10, bc_ka_2000: 10, bc_ka_4000: 10 };
    expect(jenisGangguan(d, "ka")).toBe("tuli konduktif");
    expect(jenisGangguan({ ...d, bc_ka_500: 40, bc_ka_1000: 40, bc_ka_2000: 40, bc_ka_4000: 40 }, "ka")).toBe("tuli sensorineural");
  });
});

describe("Ekokardiografi", () => {
  it("kategori LVEF & RAP", () => {
    expect(kategoriLvef(35).nada).toBe("abnormal");
    expect(kategoriLvef(45).nada).toBe("waspada");
    expect(kategoriLvef(60).nada).toBe("normal");
    expect(estimasiRap(18, "gt50")).toBe(3);
    expect(estimasiRap(24, "lt50")).toBe(15);
    expect(estimasiRap(24, "gt50")).toBe(8);
  });
});

describe("Treadmill", () => {
  it("Duke Treadmill Score", () => {
    expect(skorDuke(8, 0.6, 0)).toBeCloseTo(5);
    expect(risikoDuke(5).label).toBe("Risiko rendah");
    expect(risikoDuke(-10).label).toBe("Risiko sedang");
    expect(risikoDuke(-11).label).toBe("Risiko tinggi");
  });
  it("METs Bruce (ACSM) sesuai tabel: tahap 1 ≈ 4,6 · tahap 3 ≈ 10,2", () => {
    expect(metsBruce(3)).toBeCloseTo(4.6, 1);
    expect(metsBruce(9)).toBeCloseTo(10.2, 1);
  });
});

describe("validasiIsian", () => {
  it("membuang kunci asing & isian tersembunyi, menolak angka di luar rentang", () => {
    const { isian, galat } = validasiIsian(FORM_EKG, { asing: 1, st: "isoelektrik", st_mm: 3, hr: 999 });
    expect(isian).toEqual({ st: "isoelektrik" });
    expect(galat.some((g) => g.includes("Laju ventrikel"))).toBe(true);
  });
  it("menolak opsi eksklusif digabung opsi lain", () => {
    const { galat } = validasiIsian(FORM_EKG, { konduksi: ["tidak_ada", "lbbb"] });
    expect(galat).toHaveLength(1);
  });
  it("semua form terdaftar & kunci isian unik per form", () => {
    expect(formUntuk("Treadmill Test")?.singkat).toBe("Treadmill");
    for (const f of FORM_PENUNJANG) {
      const keys = f.seksi.flatMap((s) => s.isian.map((i) => i.key));
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
