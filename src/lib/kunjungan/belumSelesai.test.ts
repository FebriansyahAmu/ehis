import { describe, expect, it } from "vitest";
import { halamanBelumSelesai, nomorSepTerbit, pilahTindakLanjut } from "./belumSelesai";

describe("pilahTindakLanjut", () => {
  it("yang sudah diterima dokter diselesaikan, selebihnya dibatalkan", () => {
    const daftar = ["InService", "Registered", "Queued", "InService"].map((status, i) => ({ id: i, status }));
    const { selesaikan, batalkan } = pilahTindakLanjut(daftar);
    expect(selesaikan.map((k) => k.id)).toEqual([0, 3]);
    expect(batalkan.map((k) => k.id)).toEqual([1, 2]);
  });

  it("daftar kosong tetap kosong", () => {
    expect(pilahTindakLanjut([])).toEqual({ selesaikan: [], batalkan: [] });
  });
});

describe("halamanBelumSelesai", () => {
  const punya =
    (...izin: string[]) =>
    (resource: string, action: string) =>
      izin.includes(`${resource}:${action}`);

  it("poli membuka worklist rawat jalan, loket membuka admisi rawat jalan", () => {
    const kunjungan = "registration.kunjungan:read";
    expect(halamanBelumSelesai(punya(kunjungan, "clinical.rj:read"))).toBe("/ehis-care/rawat-jalan?tab=belum-selesai");
    expect(halamanBelumSelesai(punya(kunjungan, "registration.loket:read"))).toBe("/ehis-registration?tab=rj");
  });

  it("tanpa izin membaca kunjungan atau tanpa halamannya tidak ditampilkan", () => {
    expect(halamanBelumSelesai(punya("clinical.rj:read"))).toBeNull();
    expect(halamanBelumSelesai(punya("registration.kunjungan:read"))).toBeNull();
  });
});

describe("nomorSepTerbit", () => {
  it("hanya SEP yang masih terbit", () => {
    expect(nomorSepTerbit({ sep: { id: "s", noSep: "0301R001", status: "Terbit" } })).toBe("0301R001");
    expect(nomorSepTerbit({ sep: { id: "s", noSep: "0301R001", status: "Batal" } })).toBeNull();
    expect(nomorSepTerbit({ sep: { id: "s", noSep: null, status: "Draft" } })).toBeNull();
    expect(nomorSepTerbit({ sep: null })).toBeNull();
  });
});
