import { describe, expect, it } from "vitest";
import { BUTIR_INFORMASI, HUBUNGAN_SENDIRI, periksaIc, type IsianDiperiksa } from "./aturanIc";

function lengkap(): IsianDiperiksa {
  return {
    tindakanNama: "Pemasangan kateter vena sentral",
    dokterPelaksana: "dr. Andi, Sp.An",
    pemberiInformasi: null,
    informasi: BUTIR_INFORMASI.filter((b) => b.wajib).map((b) => ({ kode: b.kode, isi: `Isi ${b.label}`, dipahami: true })),
    penandaHubungan: HUBUNGAN_SENDIRI,
    penandaNama: "",
    pakaiPenerjemah: false,
    keputusan: "setuju",
    saksiPetugas: "Ns. Rina",
    waktu: "2026-12-12T09:30",
  };
}

describe("periksaIc", () => {
  it("isian lengkap → tanpa galat", () => {
    expect(periksaIc(lengkap(), "2026-12-12T09:35")).toEqual({});
  });

  it("butir UU Ps. 293 (3) yang kosong ditolak", () => {
    const i = lengkap();
    i.informasi = i.informasi.filter((b) => b.kode !== "risiko_tanpa_tindakan");
    expect(periksaIc(i)["informasi.risiko_tanpa_tindakan"]).toMatch(/wajib/);
  });

  it("butir terisi tapi belum ditandai dipahami ditolak", () => {
    const i = lengkap();
    i.informasi = [...i.informasi, { kode: "biaya", isi: "BPJS", dipahami: false }];
    expect(periksaIc(i)["informasi.biaya"]).toMatch(/dipahami/);
  });

  it("dokter lain yang memberi informasi wajib dipilih", () => {
    expect(periksaIc({ ...lengkap(), pemberiInformasi: "" }).pemberi).toBeDefined();
    expect(periksaIc({ ...lengkap(), pemberiInformasi: "dr. Sari" }).pemberi).toBeUndefined();
  });

  it("wali wajib nama; pasien sendiri tidak", () => {
    const i = { ...lengkap(), penandaHubungan: "Istri" };
    expect(periksaIc(i)["penanda.nama"]).toBeDefined();
    expect(periksaIc(lengkap())["penanda.nama"]).toBeUndefined();
  });

  it("saksi tenaga kesehatan wajib (ayat 8)", () => {
    expect(periksaIc({ ...lengkap(), saksiPetugas: " " }).saksiPetugas).toMatch(/ayat 8/);
  });

  it("penerjemah aktif wajib nama & bahasa", () => {
    expect(periksaIc({ ...lengkap(), pakaiPenerjemah: true, penerjemahNama: "Budi" }).penerjemah).toBeDefined();
  });

  it("waktu > 10 menit ke depan ditolak; ≤ 10 menit diterima", () => {
    expect(periksaIc({ ...lengkap(), waktu: "2026-12-12T10:00" }, "2026-12-12T09:30").waktu).toMatch(/masa depan/);
    expect(periksaIc({ ...lengkap(), waktu: "2026-12-12T09:40" }, "2026-12-12T09:30").waktu).toBeUndefined();
  });
});
