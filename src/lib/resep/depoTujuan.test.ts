import { describe, expect, it } from "vitest";
import { depoTujuan } from "./depoTujuan";

const depo = (...nama: string[]) => nama.map((n) => ({ nama: n }));
const LENGKAP = depo("Apotek 24 Jam", "Apotek Rawat Jalan", "Depo IGD", "Depo Rawat Inap");

describe("depoTujuan", () => {
  it("pilihan petugas didahulukan, lalu depo unitnya", () => {
    expect(depoTujuan(LENGKAP, "Apotek 24 Jam", "IGD")).toEqual({ nama: "Apotek 24 Jam" });
    expect(depoTujuan(LENGKAP, null, "Rawat Inap")).toEqual({ nama: "Depo Rawat Inap" });
    expect(depoTujuan(LENGKAP, null, "Rawat Jalan")).toEqual({ nama: "Apotek Rawat Jalan" });
  });

  it("pilihan lama yang sudah tidak ada tidak dipakai", () => {
    expect(depoTujuan(LENGKAP, "Depo Lama", "IGD")).toEqual({ nama: "Depo IGD" });
  });

  it("satu-satunya depo langsung dipakai, selain itu petugas harus memilih", () => {
    expect(depoTujuan(depo("Depo Farmasi"), null, "IGD")).toEqual({ nama: "Depo Farmasi" });
    expect(depoTujuan(depo("Apotek 24 Jam", "Depo Bedah"), null, "IGD")).toBeNull();
  });

  it("daftar yang belum atau gagal dimuat tidak menghasilkan depo", () => {
    expect(depoTujuan([], "Depo IGD", "IGD")).toBeNull();
  });
});
