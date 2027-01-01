import { describe, expect, it } from "vitest";
import { halanganAkun, halanganBeriPeran, halanganPeranStatus, perhatianAkun, tanpaUnitRawat } from "./akun";
import { inisial, rapikanUsername, usulUsername } from "./nama";
import { PERAN_PER_KELOMPOK, SEMUA_PERAN, cfgPeran, peranMenurutProfesi } from "./peran";
import { buatSandi, galatSandi } from "./sandi";
import { gabungUnitKerja, pisahUnitKerja } from "./unitKerja";

describe("nama", () => {
  it.each([
    ["dr. Budi Santoso, Sp.JP", "budi.santoso", "BS"],
    ["Ns. Dewi Lestari Putri, S.Kep", "dewi.lestari", "DL"],
    ["Prof. dr. Ahmad", "ahmad", "A"],
    ["Zoë O'Neil", "zoe.oneil", "ZO"],
    ["Nurhayati", "nurhayati", "N"],
  ])("%s → %s", (nama, username, huruf) => {
    expect(usulUsername(nama)).toBe(username);
    expect(inisial(nama)).toBe(huruf);
  });

  it("merapikan ketikan username", () => {
    expect(rapikanUsername("Budi Santoso_1")).toBe("budi.santoso1");
  });
});

describe("sandi", () => {
  it("menolak yang pendek dan yang memuat username", () => {
    expect(galatSandi("abc123", "budi")).toContain("8");
    expect(galatSandi("xBUDI.sant1", "budi.sant")).toContain("username");
    expect(galatSandi("kopi-pagi-9", "budi.sant")).toBeNull();
    expect(galatSandi("kopi-pagi-9", "")).toBeNull();
  });

  it("membuat kata sandi acak yang mudah dibacakan", () => {
    const hasil = new Set(Array.from({ length: 50 }, buatSandi));
    expect(hasil.size).toBe(50);
    hasil.forEach((sandi) => expect(sandi).toMatch(/^[^\W_0O1lI5S28BZi]{4}(-[^\W_0O1lI]{4}){2}$/));
  });
});

describe("peran", () => {
  it("memuat setiap peran tepat sekali dan aman untuk peran yang belum dikenal", () => {
    expect(PERAN_PER_KELOMPOK.flatMap((k) => k.peran).toSorted()).toEqual(SEMUA_PERAN.toSorted());
    expect(cfgPeran("PeranBaru").label).toBe("PeranBaru");
    expect(cfgPeran("constructor").label).toBe("constructor");
  });

  it("menyarankan peran menurut profesi dan spesialistiknya", () => {
    expect(peranMenurutProfesi("Dokter Spesialis", "Radiologi (Sp.Rad)")).toBe("SpRad");
    expect(peranMenurutProfesi("Dokter Spesialis", "Anak (Sp.A)")).toBe("Dokter");
    expect(peranMenurutProfesi("Non-Tenaga Kesehatan", null)).toBeNull();
    expect(peranMenurutProfesi(null, null)).toBeNull();
  });
});

describe("akun", () => {
  const admin = { userId: "a", isSuperuser: true };
  const biasa = { userId: "b", isSuperuser: false };

  it("menahan akun sendiri dan akun administrator", () => {
    expect(halanganPeranStatus(admin, { id: "a", roles: ["Admin"] })).toContain("sendiri");
    expect(halanganPeranStatus(admin, { id: "c", roles: ["Admin"] })).toBeNull();
    expect(halanganAkun(biasa, { id: "c", roles: ["Admin"] })).toContain("administrator");
    expect(halanganAkun(biasa, { id: "c", roles: ["Kasir"] })).toBeNull();
    expect(halanganBeriPeran(biasa, ["Kasir", "Admin"])).toContain("Administrator");
    expect(halanganBeriPeran(admin, ["Admin"])).toBeNull();
  });

  it("memperingatkan peran klinis yang tidak bisa membuka rekam medis", () => {
    expect(tanpaUnitRawat(["Dokter"], "Radiologi")).toBe(true);
    expect(tanpaUnitRawat(["Dokter"], "Radiologi, IGD")).toBe(false);
    expect(tanpaUnitRawat(["Dokter", "SpRad"], "Radiologi")).toBe(false);
    expect(tanpaUnitRawat(["Perawat", "Registrasi"], null)).toBe(false);
    expect(tanpaUnitRawat(["Kasir"], null)).toBe(false);
  });

  it("hanya memberi perhatian pada akun aktif", () => {
    const akun = { unitKerja: null, jenisRuangan: [] };
    expect(perhatianAkun({ ...akun, status: "Active", roles: [] })).toContain("peran");
    expect(perhatianAkun({ ...akun, status: "Active", roles: ["Perawat"] })).toContain("rekam medis");
    expect(perhatianAkun({ ...akun, status: "Active", roles: ["Perawat"], jenisRuangan: ["ICU"] })).toBeNull();
    expect(perhatianAkun({ ...akun, status: "Suspended", roles: [] })).toBeNull();
  });

  it("menyimpan unit kerja dengan bentuk yang sama seperti data lama", () => {
    expect(pisahUnitKerja(" IGD,Rawat Inap , ")).toEqual(["IGD", "Rawat Inap"]);
    expect(gabungUnitKerja(["IGD", "Rawat Inap"])).toBe("IGD, Rawat Inap");
  });
});
