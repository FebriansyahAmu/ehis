import { describe, expect, it } from "vitest";
import { berlakuDi } from "./jenis";
import { balikkanSemua, hitungSel, keadaan, kebalikan, ruanganTertaut, susunPeta, terapkan } from "./peta";

const IGD = { id: "igd", tipe: "IGD" };
const POLI = { id: "poli", tipe: "Rawat_Jalan" };
const LAB = { id: "lab", tipe: "Laboratorium" };
const RAD = { id: "rad", tipe: "Radiologi" };
const RUANGAN = [IGD, POLI, LAB, RAD];

const INFUS = { id: "infus", jenis: "tindakan" as const };
const JAHIT = { id: "jahit", jenis: "tindakan" as const };
const HB = { id: "hb", jenis: "lab" as const };
const THORAX = { id: "thorax", jenis: "rad" as const };

describe("ruangan yang berlaku", () => {
  it("lab hanya di laboratorium dan radiologi hanya di radiologi", () => {
    expect(RUANGAN.filter((r) => berlakuDi("lab", r.tipe))).toEqual([LAB]);
    expect(RUANGAN.filter((r) => berlakuDi("rad", r.tipe))).toEqual([RAD]);
  });

  it("tindakan berlaku di semua ruangan kecuali tempat penyimpanan", () => {
    expect(RUANGAN.every((r) => berlakuDi("tindakan", r.tipe))).toBe(true);
    expect(["Farmasi", "Gudang_Farmasi", "Gudang", "Troli_Emergensi", "Stok_Ruangan"].some((tipe) => berlakuDi("tindakan", tipe))).toBe(false);
  });

  it("obat dan BMHP hanya di depo dan gudang farmasi, bukan di troli atau persediaan ruangan", () => {
    const tipe = ["Farmasi", "Gudang_Farmasi", "Gudang", "Troli_Emergensi", "Stok_Ruangan", "IGD", "Rawat_Inap"];
    expect(tipe.filter((t) => berlakuDi("obat", t))).toEqual(["Farmasi", "Gudang_Farmasi"]);
    expect(tipe.filter((t) => berlakuDi("bmhp", t))).toEqual(["Farmasi", "Gudang_Farmasi"]);
  });
});

describe("peta tautan", () => {
  it("memakai ulang himpunan lama bila isinya sama", () => {
    const lama = susunPeta([{ id: "infus", ruanganIds: ["igd", "poli"] }, { id: "hb", ruanganIds: ["lab"] }]);
    const baru = susunPeta([{ id: "infus", ruanganIds: ["poli", "igd"] }, { id: "hb", ruanganIds: [] }], lama);
    expect(baru.get("infus")).toBe(lama.get("infus"));
    expect(baru.get("hb")).toEqual(new Set());
  });

  it("menambah dan melepas tanpa mengubah peta asal dan baris lain", () => {
    const asal = susunPeta([{ id: "infus", ruanganIds: ["igd"] }, { id: "jahit", ruanganIds: ["igd"] }]);
    const tambah = { boleh: true, baris: [{ ...INFUS, ruanganIds: ["poli", "igd"] }] };
    const hasil = terapkan(asal, tambah);
    expect(hasil.get("infus")).toEqual(new Set(["igd", "poli"]));
    expect(hasil.get("jahit")).toBe(asal.get("jahit"));
    expect(asal.get("infus")).toEqual(new Set(["igd"]));
    expect(terapkan(hasil, { boleh: false, baris: [{ ...INFUS, ruanganIds: ["igd"] }] }).get("infus")).toEqual(new Set(["poli"]));
  });

  it("menerima baris yang belum ada di peta", () => {
    expect(ruanganTertaut(susunPeta([]), "baru").size).toBe(0);
    expect(terapkan(susunPeta([]), { boleh: true, baris: [{ ...HB, ruanganIds: ["lab"] }] }).get("hb")).toEqual(new Set(["lab"]));
  });
});

describe("hitungan sel", () => {
  it("hanya menghitung sel yang berlaku", () => {
    const peta = susunPeta([{ id: "infus", ruanganIds: ["igd"] }, { id: "hb", ruanganIds: ["lab"] }]);
    expect(hitungSel(peta, [INFUS, HB, THORAX], RUANGAN)).toEqual({ isi: 2, total: 6 });
  });

  it("tetap menghitung tautan lama di ruangan yang tidak berlaku supaya bisa dilepas", () => {
    const peta = susunPeta([{ id: "hb", ruanganIds: ["igd"] }]);
    expect(hitungSel(peta, [HB], [IGD])).toEqual({ isi: 1, total: 1 });
    expect(balikkanSemua(peta, [HB], [IGD])).toEqual({ boleh: false, baris: [{ ...HB, ruanganIds: ["igd"] }] });
  });

  it("membedakan kosong, sebagian, dan semua", () => {
    expect(keadaan({ isi: 0, total: 0 })).toBe("kosong");
    expect(keadaan({ isi: 1, total: 3 })).toBe("sebagian");
    expect(keadaan({ isi: 3, total: 3 })).toBe("semua");
  });
});

describe("ubah semua sekaligus", () => {
  it("melengkapi yang belum tertaut dan hanya memuat sel yang berubah", () => {
    const peta = susunPeta([{ id: "infus", ruanganIds: ["igd"] }]);
    expect(balikkanSemua(peta, [INFUS, JAHIT, HB], [IGD])).toEqual({ boleh: true, baris: [{ ...JAHIT, ruanganIds: ["igd"] }] });
  });

  it("melepas semuanya bila sudah lengkap, dan bisa diurungkan persis", () => {
    const peta = susunPeta([{ id: "infus", ruanganIds: ["igd", "poli"] }, { id: "jahit", ruanganIds: ["igd"] }]);
    const lepas = balikkanSemua(peta, [INFUS, JAHIT], [IGD]);
    expect(lepas).toEqual({ boleh: false, baris: [{ ...INFUS, ruanganIds: ["igd"] }, { ...JAHIT, ruanganIds: ["igd"] }] });
    if (!lepas) throw new Error("perubahan kosong");
    const balik = kebalikan(lepas, RUANGAN);
    if (!balik) throw new Error("tidak bisa diurungkan");
    expect(terapkan(terapkan(peta, lepas), balik)).toEqual(peta);
  });

  it("mengurungkan pelepasan hanya untuk tautan yang masih diterima", () => {
    const lepas = { boleh: false, baris: [{ ...HB, ruanganIds: ["igd", "lab"] }, { ...THORAX, ruanganIds: ["igd", "hilang"] }] };
    expect(kebalikan(lepas, RUANGAN)).toEqual({ boleh: true, baris: [{ ...HB, ruanganIds: ["lab"] }] });
    expect(kebalikan({ boleh: false, baris: [{ ...THORAX, ruanganIds: ["igd"] }] }, RUANGAN)).toBeNull();
    expect(kebalikan({ ...lepas, boleh: true }, RUANGAN)).toEqual({ ...lepas, boleh: false });
  });

  it("tidak menghasilkan perubahan bila tidak ada sel yang berlaku", () => {
    expect(balikkanSemua(susunPeta([]), [HB], [IGD, POLI])).toBeNull();
  });
});
