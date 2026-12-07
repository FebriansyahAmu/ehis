import { describe, expect, it } from "vitest";
import { cekKodeVentilasi, jamDariMenit, ringkasVentilasi, type EpisodeVentilasi } from "./ventilasi";

const t = (s: string) => new Date(`${s}+07:00`);
const inv = (mulai: string, selesai: string | null): EpisodeVentilasi => ({ jenis: "Invasif", mulai: t(mulai), selesai: selesai ? t(selesai) : null });
const batas = { masuk: t("2026-12-01T08:00:00"), pulang: t("2026-12-10T10:00:00") };

describe("ringkasVentilasi", () => {
  it("tanpa episode → nol", () => {
    const r = ringkasVentilasi([], batas);
    expect(r).toMatchObject({ jam: 0, rentang: [], mulai: null, berjalan: false });
  });

  it("satu episode 50 jam 30 menit → 50 jam", () => {
    const r = ringkasVentilasi([inv("2026-12-02T10:00:00", "2026-12-04T12:30:00")], batas);
    expect(r.jam).toBe(50);
    expect(r.terpanjangJam).toBe(50);
  });

  it("non-invasif tidak dihitung", () => {
    const r = ringkasVentilasi([{ jenis: "NonInvasif", mulai: t("2026-12-02T10:00:00"), selesai: t("2026-12-02T20:00:00") }], batas);
    expect(r.jam).toBe(0);
  });

  it("episode tumpang-tindih digabung, terpisah dijumlah", () => {
    const r = ringkasVentilasi(
      [inv("2026-12-02T00:00:00", "2026-12-02T10:00:00"), inv("2026-12-02T08:00:00", "2026-12-02T12:00:00"), inv("2026-12-05T00:00:00", "2026-12-05T06:00:00")],
      batas,
    );
    expect(r.rentang).toHaveLength(2);
    expect(r.jam).toBe(18);
    expect(r.terpanjangJam).toBe(12);
    expect(r.mulai).toEqual(t("2026-12-02T00:00:00"));
    expect(r.selesai).toEqual(t("2026-12-05T06:00:00"));
  });

  it("berjalan dihitung sampai pulang dan ditandai", () => {
    const r = ringkasVentilasi([inv("2026-12-09T10:00:00", null)], batas);
    expect(r.berjalan).toBe(true);
    expect(r.jam).toBe(24);
  });

  it("dipotong ke batas masuk", () => {
    const r = ringkasVentilasi([inv("2026-12-01T06:00:00", "2026-12-01T10:00:00")], batas);
    expect(r.terpotong).toBe(true);
    expect(r.jam).toBe(2);
  });

  it("pemakaian singkat minimal 1 jam", () => {
    expect(jamDariMenit(20)).toBe(1);
    expect(jamDariMenit(0)).toBe(0);
  });
});

describe("cekKodeVentilasi", () => {
  const pendek = ringkasVentilasi([inv("2026-12-02T10:00:00", "2026-12-03T10:00:00")], batas);
  const panjang = ringkasVentilasi([inv("2026-12-02T10:00:00", "2026-12-06T10:00:00")], batas);

  it("tanpa log & tanpa kode → tidak berlaku", () => {
    expect(cekKodeVentilasi(ringkasVentilasi([], batas), ["99.04"]).status).toBe("tidak_berlaku");
  });
  it("kode tanpa log → peringatan", () => {
    expect(cekKodeVentilasi(ringkasVentilasi([], batas), ["96.71"]).status).toBe("peringatan");
  });
  it("24 jam + 96.71 → lolos", () => {
    expect(cekKodeVentilasi(pendek, ["96.71"]).status).toBe("lolos");
  });
  it("24 jam + 96.72 → peringatan", () => {
    expect(cekKodeVentilasi(pendek, ["9672"]).status).toBe("peringatan");
  });
  it("96 jam + 96.71 → peringatan", () => {
    expect(panjang.terpanjangJam).toBe(96);
    expect(cekKodeVentilasi(panjang, ["96.71"]).keterangan).toContain("96.72");
  });
  it("log tanpa kode → peringatan menyebut kode", () => {
    expect(cekKodeVentilasi(panjang, []).keterangan).toContain("96.72 belum ada");
  });
});
