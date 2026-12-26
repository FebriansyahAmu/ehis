import { describe, expect, it } from "vitest";
import { galatBuang, satuanSisa, sisaAwal, toSisa } from "./isianSisa";

const dibuang = { jenis: "Dibuang" as const, jumlah: "0,5", satuan: "ml", cara: "SaluranAir" as const };

describe("isian sisa obat", () => {
  it("membaca jumlah berkoma dan mengembalikannya saat diubah", () => {
    expect(toSisa(dibuang, true)).toEqual({ ...dibuang, jumlah: 0.5 });
    expect(sisaAwal({ ...dibuang, jumlah: 0.5 })).toEqual(dibuang);
  });

  it("habis terpakai hanya berlaku untuk obat yang diberikan", () => {
    const habis = { ...sisaAwal(undefined), jenis: "Habis" as const };
    expect(toSisa(habis, true)).toEqual({ jenis: "Habis" });
    expect(toSisa(habis, false)).toBeUndefined();
  });

  it("pembuangan wajib punya jumlah dan cara", () => {
    expect(galatBuang(sisaAwal(undefined))).toEqual({ jumlah: null, cara: null });
    expect(galatBuang(dibuang)).toEqual({ jumlah: null, cara: null });
    expect(galatBuang({ ...dibuang, jumlah: " ", cara: null })).toEqual({ jumlah: expect.any(String), cara: expect.any(String) });
    expect(galatBuang({ ...dibuang, jumlah: "0" }).jumlah).not.toBeNull();
  });

  it("satuan obat ikut ditawarkan sekali saja", () => {
    expect(satuanSisa("ampul")).toEqual(["ml", "mg", "mcg", "ampul"]);
    expect(satuanSisa("ml")).toEqual(["ml", "mg", "mcg"]);
  });
});
