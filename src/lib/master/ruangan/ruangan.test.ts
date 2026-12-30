import { describe, expect, it } from "vitest";
import type { LocationNode, OrganizationNode } from "@/components/master/ruangan/ruanganShared";
import { CreateUnitInput, UpdateUnitInput, type AlamatDTO } from "@/lib/schemas/ruangan";
import { ALAMAT_KOSONG, alamatTerisi, alamatUnitBaru } from "./alamat";
import { ruanganUbah, unitBaru, unitUbah } from "./isian";
import { galatRuangan, galatUnit } from "./periksa";

const RS: AlamatDTO = {
  jalan: "Jl. Trans Sulawesi No. 1",
  kelurahan: "Sumber Rejo",
  kecamatan: "Modayag",
  kota: "Kabupaten Bolaang Mongondow Timur",
  provinsi: "Sulawesi Utara",
  kodePos: "95781",
  kodeWilayah: "71.10.04.2022",
};
const INDUK = "7b0f9f5e-6c1c-4f0e-9c55-0d9f3b1f1a11";
const unit = (ubahan: Partial<OrganizationNode> = {}): OrganizationNode => ({
  id: "org-1", type: "Organization", name: "Hemodialisa", kode: "UN2612001", orgType: "dept", active: true, telp: "", alamat: RS, parentId: INDUK, ...ubahan,
});
const ruangan = (ubahan: Partial<LocationNode> = {}): LocationNode => ({
  id: "loc-1", type: "Location", name: "HD 1", kode: "R2612001", locationType: "Rawat_Jalan", kelas: "—", kapasitas: 1, parentId: INDUK, beds: [], ...ubahan,
});

describe("alamat unit", () => {
  it("unit baru memakai alamat RS, kecuali induknya punya alamat sendiri", () => {
    const klinik = { ...RS, jalan: "Jl. Klinik Satelit" };
    const ikut = { alamat: RS, ikutAlamatRs: true };
    expect(alamatUnitBaru(RS)).toEqual(ikut);
    expect(alamatUnitBaru(RS, unit({ isRoot: true, parentId: null }))).toEqual(ikut);
    expect(alamatUnitBaru(RS, unit({ ikutAlamatRs: true, alamat: klinik }))).toEqual(ikut);
    expect(alamatUnitBaru(RS, unit({ alamat: ALAMAT_KOSONG }))).toEqual(ikut);
    expect(alamatUnitBaru(RS, unit({ alamat: klinik }))).toEqual({ alamat: klinik, ikutAlamatRs: false });
    expect(alamatUnitBaru(RS, unit({ alamat: RS }))).toEqual({ alamat: RS, ikutAlamatRs: false });
    expect(alamatTerisi(ALAMAT_KOSONG)).toBe(false);
  });

  it("kode desa Kemendagri bertitik diterima saat menambah dan mengubah unit", () => {
    expect(CreateUnitInput.safeParse(unitBaru(unit())).success).toBe(true);
    expect(UpdateUnitInput.safeParse(unitUbah(unit({ version: 3 }))).success).toBe(true);
    expect(galatRuangan(ruangan({ alamatOverride: RS }))).toEqual({});
    for (const kodeWilayah of ["", "71", "71.10", "71.10.04", "7110042022"]) {
      expect(galatUnit(unit({ alamat: { ...RS, kodeWilayah } }))).toEqual({});
    }
    expect(galatUnit(unit({ alamat: { ...RS, kodeWilayah: "71.10.4" } }))).toEqual({ "alamat.kodeWilayah": expect.stringContaining("Pilih ulang") });
  });

  it("unit yang mengikuti RS tidak mengirim alamat, supaya server memakai yang terbaru", () => {
    expect(unitBaru(unit({ ikutAlamatRs: true })).alamat).toBeNull();
    expect(unitUbah(unit({ ikutAlamatRs: true, version: 1 })).alamat).toBeNull();
    expect(unitBaru(unit()).alamat).toEqual(RS);
  });

  it("telepon dan email yang dikosongkan ikut terhapus", () => {
    expect(unitUbah(unit({ version: 1, telp: " ", email: "" }))).toMatchObject({ telp: null, email: null });
    expect(UpdateUnitInput.safeParse(unitUbah(unit({ version: 1, telp: "", email: "" }))).success).toBe(true);
    expect(CreateUnitInput.safeParse(unitBaru(unit({ telp: "", email: "" }))).success).toBe(true);
  });

  it("bed yang salah disebut di barisnya, bukan di nama ruangan", () => {
    const beds = [{ id: "b1", name: "Bed 1", kode: "BD1", status: "active" as const }, { id: "b2", name: " ", kode: "", status: "active" as const }];
    expect(galatRuangan(ruangan({ beds, kapasitas: 2 }))).toEqual({ "beds.1.nama": "Nama wajib", "beds.1.kode": "Kode wajib" });
    expect(galatRuangan(ruangan({ beds: beds.slice(0, 1) }))).toEqual({});
  });

  it("galat disebut per isian", () => {
    expect(galatUnit(unit({ name: " ", email: "bukan-email" }))).toEqual({ nama: "Nama wajib", email: "Email tidak valid" });
    expect(galatUnit(unit({ alamat: ALAMAT_KOSONG }))).toEqual({ alamat: expect.stringContaining("masih kosong") });
    expect(galatUnit(unit({ alamat: ALAMAT_KOSONG, ikutAlamatRs: true }))).toEqual({});
    expect(galatUnit(unit({ gps: { lat: 106.8, lng: -6.2 } }))).toEqual({ "gps.lat": "Latitude antara -90 dan 90" });
    expect(galatRuangan(ruangan({ alamatOverride: ALAMAT_KOSONG }))).toEqual({ alamatOverride: expect.stringContaining("masih kosong") });
    expect(ruanganUbah(ruangan({ version: 2 }))).toMatchObject({ overrideAlamat: false, alamatOverride: null, expectedVersion: 2 });
  });
});
