import { describe, expect, it } from "vitest";
import { labelZona, sebutSelisih } from "./labelZona";
import {
  parseClientDateTime, rsDayDiff, rsJam, rsKodeBulan, rsKodeHari, rsLabelZona, rsMenitDariUtc, rsTanggal,
} from "./rsTime";

const JAKARTA = "Asia/Jakarta";
const MAKASSAR = "Asia/Makassar";
const JAYAPURA = "Asia/Jayapura";
const MALAM_TAHUN_BARU = new Date("2026-12-31T16:30:00Z");

describe("tanggal dan jam menurut zona rumah sakit", () => {
  it("instan yang sama bisa jatuh di hari, bulan, dan tahun yang berbeda", () => {
    expect(rsKodeHari(MALAM_TAHUN_BARU, JAKARTA)).toBe("261231");
    expect(rsKodeHari(MALAM_TAHUN_BARU, MAKASSAR)).toBe("270101");
    expect(rsKodeBulan(MALAM_TAHUN_BARU, JAKARTA)).toBe("2612");
    expect(rsKodeBulan(MALAM_TAHUN_BARU, MAKASSAR)).toBe("2701");
    expect(rsTanggal(MALAM_TAHUN_BARU, JAYAPURA)).toBe("01 Jan 2027");
  });

  it("jam mengikuti zona", () => {
    expect([JAKARTA, MAKASSAR, JAYAPURA].map((z) => rsJam(MALAM_TAHUN_BARU, z))).toEqual(["23:30", "00:30", "01:30"]);
  });

  it("hari rawat dihitung dari hari kalender rumah sakit", () => {
    const masuk = new Date("2026-12-25T15:30:00Z");
    const keluar = new Date("2026-12-25T16:30:00Z");
    expect(rsDayDiff(masuk, keluar, JAKARTA)).toBe(0);
    expect(rsDayDiff(masuk, keluar, MAKASSAR)).toBe(1);
  });

  it("jam yang diketik dibaca sebagai jam rumah sakit, kecuali sudah membawa zona", () => {
    expect(parseClientDateTime("2026-12-26T10:00", MAKASSAR)?.toISOString()).toBe("2026-12-26T02:00:00.000Z");
    expect(parseClientDateTime("2026-12-26T10:00", JAYAPURA)?.toISOString()).toBe("2026-12-26T01:00:00.000Z");
    expect(parseClientDateTime("2026-12-26T10:00:00+07:00", MAKASSAR)?.toISOString()).toBe("2026-12-26T03:00:00.000Z");
  });
});

describe("nama zona", () => {
  it("memakai WIB, WITA, WIT menurut selisih dari UTC, bukan menurut nama kotanya", () => {
    expect([JAKARTA, MAKASSAR, JAYAPURA].map((z) => rsLabelZona(MALAM_TAHUN_BARU, z))).toEqual(["WIB", "WITA", "WIT"]);
    expect(rsLabelZona(MALAM_TAHUN_BARU, "Asia/Shanghai")).toBe("WITA");
    expect(rsMenitDariUtc(MALAM_TAHUN_BARU, MAKASSAR)).toBe(480);
  });

  it("zona di luar Indonesia ditulis sebagai selisih dari UTC", () => {
    expect(labelZona(0)).toBe("UTC+0");
    expect(labelZona(330)).toBe("UTC+5:30");
    expect(labelZona(-210)).toBe("UTC-3:30");
  });

  it("selisih disebut dalam jam dan menit", () => {
    expect(sebutSelisih(60)).toBe("1 jam");
    expect(sebutSelisih(-120)).toBe("2 jam");
    expect(sebutSelisih(-90)).toBe("1 jam 30 menit");
    expect(sebutSelisih(30)).toBe("30 menit");
  });
});
