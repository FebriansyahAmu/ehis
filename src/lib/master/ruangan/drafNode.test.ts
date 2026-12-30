import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { BedSubRecord, LocationNode, OrganizationNode } from "@/components/master/ruangan/ruanganShared";
import { DRAF_NODE, pasangNode, pilahDraf } from "./drafNode";
import { gpsInput, isiKoordinat } from "./koordinat";
import { nodeBaru } from "./nodeBaru";
import { galatRuangan, galatUnit } from "./periksa";

const RS_ID = "7b0f9f5e-6c1c-4f0e-9c55-0d9f3b1f1a11";
const MEDIK = "7b0f9f5e-6c1c-4f0e-9c55-0d9f3b1f1a12";
const ALAMAT = { jalan: "Jl. Satu", kelurahan: "", kecamatan: "", kota: "", provinsi: "", kodePos: "", kodeWilayah: "" };
const bed = (id: string, ubahan: Partial<BedSubRecord> = {}): BedSubRecord => ({ id, name: id, kode: id.toUpperCase(), status: "active", ...ubahan });
const rs: OrganizationNode = { id: RS_ID, type: "Organization", name: "RS", kode: "RS", orgType: "prov", active: true, telp: "", alamat: ALAMAT, parentId: null, isRoot: true, version: 1 };
const unit = (ubahan: Partial<OrganizationNode> = {}): OrganizationNode => ({ ...rs, id: MEDIK, name: "Medik", kode: "UN2612001", orgType: "dept", parentId: RS_ID, isRoot: false, ...ubahan });
const melati = (ubahan: Partial<LocationNode> = {}): LocationNode => ({
  id: "r-1", type: "Location", name: "Melati", kode: "R1", locationType: "Rawat_Inap", kelas: "—", kapasitas: 4, parentId: MEDIK, beds: [bed("b1"), bed("b2")], version: 1, ...ubahan,
});
const catat = <T extends OrganizationNode | LocationNode>(dasar: T, ubahan: Partial<T>) => DRAF_NODE.tulis(dasar.id, { tab: "master" }, { dasar, isian: { ...dasar, ...ubahan } });

beforeAll(() => vi.stubGlobal("window", { addEventListener: () => undefined, removeEventListener: () => undefined }));
afterEach(() => [MEDIK, "r-1", "org-baru"].forEach(DRAF_NODE.buang));

describe("isian yang belum disimpan", () => {
  it("dipasang di atas data terbaru tanpa menimpa perubahan petugas lain", () => {
    const dasar = melati();
    const isian = { ...dasar, name: "Melati Baru", beds: [bed("b1", { name: "Bed 1A" }), bed("baru", { baru: true })] };
    const terbaru = melati({ kapasitas: 8, version: 2, beds: [bed("b1", { status: "inactive" }), bed("b2"), bed("b3")] });
    expect(pasangNode({ dasar, isian }, terbaru)).toEqual({
      ...terbaru,
      name: "Melati Baru",
      beds: [bed("b1", { name: "Bed 1A", status: "inactive" }), bed("b3"), bed("baru", { baru: true })],
    });
    expect(pasangNode({ dasar, isian: dasar }, terbaru)).toEqual(terbaru);
  });

  it("bed yang sudah dihapus petugas lain tidak ikut kembali", () => {
    const dasar = melati();
    const isian = { ...dasar, beds: [bed("b1"), bed("b2", { name: "Bed Dua" })] };
    expect(pasangNode({ dasar, isian }, melati({ beds: [bed("b1")] }))).toMatchObject({ beds: [bed("b1")] });
  });

  it("bed baru yang ternyata sudah masuk tidak ditulis dua kali, kode yang sama untuk bed lain tetap ditampilkan", () => {
    const dasar = melati();
    const isian = { ...dasar, beds: [...dasar.beds, bed("sementara", { name: "Bed 3", kode: "BD3", baru: true })] };
    const masuk = (name: string) => melati({ version: 2, beds: [...dasar.beds, bed("b3", { name, kode: "BD3" })] });
    expect(pasangNode({ dasar, isian }, masuk("Bed 3"))).toEqual(masuk("Bed 3"));
    expect(pasangNode({ dasar, isian }, masuk("Bed Jendela"))).toMatchObject({ beds: [{}, {}, { id: "b3" }, { id: "sementara" }] });
  });

  it("alamat dan pilihan mengikuti RS dipasang sebagai satu isian", () => {
    const dasar = unit({ ikutAlamatRs: false });
    const alamat = { ...ALAMAT, jalan: "Jl. Satelit" };
    expect(pasangNode({ dasar, isian: { ...dasar, alamat } }, unit({ ikutAlamatRs: true, version: 2 }))).toEqual(unit({ alamat, ikutAlamatRs: false, version: 2 }));
    expect(pasangNode({ dasar, isian: { ...dasar, name: "Medik 2" } }, unit({ ikutAlamatRs: true, version: 2 }))).toEqual(unit({ name: "Medik 2", ikutAlamatRs: true, version: 2 }));
  });

  it("dilanjutkan bila datanya masih ada, dan dibuang bila unitnya sudah dihapus", () => {
    const baru = unit({ id: "org-baru", version: undefined, parentId: MEDIK });
    catat(unit(), { name: "Medik 2" });
    catat(baru, { name: "Hemodialisa" });
    expect(pilahDraf([rs, unit({ version: 4 })])).toEqual({ lanjutan: [unit({ version: 4 }), baru], yatim: [] });
    expect(pilahDraf([rs])).toEqual({ lanjutan: [], yatim: [MEDIK, "org-baru"] });
  });
});

describe("node baru", () => {
  it("langsung lolos pemeriksaan dan memakai kode berikutnya", () => {
    const ruangan = nodeBaru("location", unit(), [rs, unit()]);
    const sub = nodeBaru("sub-org", unit(), [rs, unit()]);
    expect(ruangan).toMatchObject({ type: "Location", parentId: MEDIK, beds: [], name: "Ruangan Baru" });
    expect(sub).toMatchObject({ type: "Organization", parentId: MEDIK, name: "Sub-Unit Baru", ikutAlamatRs: false });
    expect(sub.kode).not.toBe(unit().kode);
    expect(nodeBaru("unit", rs, [rs])).toMatchObject({ name: "Unit Baru", ikutAlamatRs: true, alamat: ALAMAT });
  });
});

describe("koordinat GPS", () => {
  it("dikosongkan berarti tidak ada titik, bukan nol", () => {
    expect(isiKoordinat({ lat: "-6.1", lng: "" }, "lat", "")).toBeUndefined();
    expect(gpsInput(undefined)).toBeNull();
    expect(gpsInput({ lat: " ", lng: "" })).toBeNull();
    expect(gpsInput({ lat: "-6,1944", lng: " 106.8229 " })).toEqual({ lat: -6.1944, lng: 106.8229 });
  });

  it("wajib berpasangan dan berupa angka", () => {
    expect(galatUnit(unit({ gps: { lat: "-6.1", lng: "" } }))).toEqual({ "gps.lng": expect.stringContaining("Isi Longitude") });
    expect(galatUnit(unit({ gps: { lat: "utara", lng: "106.8" } }))).toEqual({ "gps.lat": expect.stringContaining("Isi Latitude") });
    expect(galatUnit(unit({ gps: { lat: "0", lng: "109.3" } }))).toEqual({});
  });

  it("satu salinan dari peta mengisi keduanya", () => {
    const pasangan = { lat: "-6.1944", lng: "106.8229" };
    expect(isiKoordinat(undefined, "lat", "-6.1944, 106.8229")).toEqual(pasangan);
    expect(isiKoordinat({ lat: "1", lng: "2" }, "lng", " -6.1944 106.8229 ")).toEqual(pasangan);
    expect(isiKoordinat(undefined, "lat", "-6,1944")).toEqual({ lat: "-6,1944", lng: "" });
  });
});

describe("pemeriksaan bed di layar", () => {
  it("menyebut kode kembar, kapasitas yang kurang, dan tempat obat yang punya bed", () => {
    expect(galatRuangan(melati({ kapasitas: 1 }))).toEqual({ kapasitas: expect.stringContaining("paling sedikit 2") });
    expect(galatRuangan(melati({ beds: [bed("b1"), bed("b2", { kode: "B1" })] }))).toEqual({ "beds.1.kode": expect.stringContaining("Kode B1") });
    expect(galatRuangan(melati({ locationType: "Troli_Emergensi" }))).toEqual({ locationType: expect.stringContaining("tidak punya bed") });
  });
});
