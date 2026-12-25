import { describe, expect, it } from "vitest";
import { cocokkanParameter } from "./cocokkanParameter";

const LAMA = [{ id: "p1", nama: "Hemoglobin" }, { id: "p2", nama: "Leukosit" }, { id: "p3", nama: "Trombosit" }];

describe("cocokkan parameter katalog lab", () => {
  it("mempertahankan id parameter yang namanya sama, apa pun urutannya", () => {
    const leukosit = { nama: " leukosit ", satuan: "10^3/uL" }, hb = { nama: "Hemoglobin", satuan: "g/dL" }, trombosit = { nama: "Trombosit", satuan: "" };
    expect(cocokkanParameter(LAMA, [leukosit, hb, trombosit])).toEqual({
      ubah: [{ id: "p2", data: leukosit }, { id: "p1", data: hb }, { id: "p3", data: trombosit }],
      tambah: [], hapus: [],
    });
  });

  it("menambah yang baru dan menghapus yang tidak ada lagi", () => {
    const eritrosit = { nama: "Eritrosit" };
    expect(cocokkanParameter(LAMA, [{ nama: "Hemoglobin" }, eritrosit])).toEqual({
      ubah: [{ id: "p1", data: { nama: "Hemoglobin" } }], tambah: [eritrosit], hapus: ["p2", "p3"],
    });
  });

  it("nama kembar memakai id yang berbeda", () => {
    const { ubah, tambah } = cocokkanParameter([{ id: "a", nama: "Warna" }, { id: "b", nama: "Warna" }], [{ nama: "Warna" }, { nama: "Warna" }, { nama: "Warna" }]);
    expect(ubah.map((u) => u.id)).toEqual(["a", "b"]);
    expect(tambah).toHaveLength(1);
  });
});
