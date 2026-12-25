import { describe, expect, it } from "vitest";
import { alasanTolakTulis } from "./tulisRekamMedis";

const kunjungan = (status: string, terkunci = false) => ({ status, lockedAt: terkunci ? new Date() : null });

describe("alasanTolakTulis", () => {
  it("pasien yang sedang dilayani boleh ditulis", () => {
    expect(alasanTolakTulis(kunjungan("InService"))).toBeNull();
  });

  it.each(["Registered", "Queued"])("%s ditolak, kecuali rute yang dikerjakan sebelum pasien diterima", (status) => {
    expect(alasanTolakTulis(kunjungan(status))).toContain("belum diterima");
    expect(alasanTolakTulis(kunjungan(status), { sebelumDiterima: true })).toBeNull();
  });

  it("kunjungan selesai ditolak, kecuali dokumen kepulangan", () => {
    expect(alasanTolakTulis(kunjungan("Completed", true))).toContain("terkunci");
    expect(alasanTolakTulis(kunjungan("Completed", true), { saatTerkunci: true })).toBeNull();
  });

  it("kunjungan batal selalu ditolak", () => {
    expect(alasanTolakTulis(kunjungan("Cancelled"), { saatTerkunci: true, sebelumDiterima: true })).toContain("dibatalkan");
  });
});
