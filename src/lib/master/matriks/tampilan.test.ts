import { describe, expect, it } from "vitest";
import type { BarisMatriksDTO } from "@/lib/schemas/master/matriks/matriks";
import { susunPeta } from "./peta";
import { susunRuangan } from "./ruangan";
import { hanyaJenis, kelompokkan, ringkas, ruanganDipakai, saringBaris, terbukaAwal } from "./tampilan";

const baris = (id: string, isi: Partial<BarisMatriksDTO> = {}): BarisMatriksDTO => ({
  id, jenis: "tindakan", kode: "", nama: id, kategori: "Tindakan_Medis", keterangan: null, tanda: [], ruanganIds: [], ...isi,
});
const ruang = (id: string, tipe: string) => ({ id, kode: id, nama: id, tipe, unitId: "u", unitNama: "Unit" });

const INFUS = baris("Pasang infus", { kode: "38.93", keterangan: "Sederhana", ruanganIds: ["igd"] });
const JAHIT = baris("Jahit luka", { kategori: "Bedah_Minor" });
const HB = baris("Hemoglobin", { jenis: "lab", kategori: "Laboratorium", keterangan: "Hematologi", ruanganIds: ["lab"] });
const THORAX = baris("Foto thorax", { jenis: "rad", kategori: "Radiologi", keterangan: "XR" });
const SEMUA = [THORAX, HB, JAHIT, INFUS];
const TANPA_SARINGAN = { kata: "", kategori: null, hanya: null };

describe("kelompok layanan", () => {
  it("mengurutkan kategori tindakan lebih dulu, lalu lab dan radiologi", () => {
    expect(kelompokkan(SEMUA).map((k) => k.label)).toEqual(["Tindakan Medis Umum", "Bedah Minor", "Laboratorium", "Radiologi"]);
  });

  it("menaruh kategori yang tidak dikenal di belakang kategori lain sejenisnya", () => {
    expect(kelompokkan([baris("x", { kategori: "Baru" }), HB, JAHIT]).map((k) => k.label)).toEqual(["Bedah Minor", "Baru", "Laboratorium"]);
  });

  it("memakai nama dan urutan kategori katalog obat dan BMHP", () => {
    const farmasi = [
      baris("Kasa", { jenis: "bmhp", kategori: "Kasa & Pembalut" }),
      baris("NaCl", { jenis: "obat", kategori: "Vitamin_Cairan" }),
      baris("Ceftriaxone", { jenis: "obat", kategori: "Antibiotik" }),
    ];
    expect(kelompokkan(farmasi).map((k) => k.label)).toEqual(["Antibiotik", "Vitamin & Cairan", "Kasa & Pembalut"]);
  });

  it("membuka kelompok sampai batas baris, dan kelompok pertama selalu terbuka", () => {
    const kelompok = kelompokkan(SEMUA);
    expect([...terbukaAwal(kelompok, 2)]).toEqual(["Tindakan_Medis", "Bedah_Minor"]);
    expect([...terbukaAwal(kelompok, 0)]).toEqual(["Tindakan_Medis"]);
  });
});

describe("saringan", () => {
  it("mencocokkan setiap kata ke nama, kode, atau keterangan", () => {
    expect(saringBaris(SEMUA, { ...TANPA_SARINGAN, kata: " INFUS 38 " })).toEqual([INFUS]);
    expect(saringBaris(SEMUA, { ...TANPA_SARINGAN, kata: "hemato" })).toEqual([HB]);
    expect(saringBaris(SEMUA, { ...TANPA_SARINGAN, kata: "infus xr" })).toEqual([]);
  });

  it("mencocokkan juga penanda obat", () => {
    const morfin = baris("Morfin", { jenis: "obat", tanda: ["ham", "narkotika"] });
    expect(saringBaris([INFUS, morfin], { ...TANPA_SARINGAN, kata: "narko" })).toEqual([morfin]);
  });

  it("menggabungkan kategori dan daftar yang dikunci", () => {
    expect(saringBaris(SEMUA, { ...TANPA_SARINGAN, kategori: "Radiologi" })).toEqual([THORAX]);
    expect(saringBaris(SEMUA, { ...TANPA_SARINGAN, hanya: new Set([JAHIT.id, HB.id]), kategori: "Laboratorium" })).toEqual([HB]);
  });
});

describe("kolom ruangan", () => {
  const RUANGAN = [ruang("igd", "IGD"), ruang("lab", "Laboratorium"), ruang("rad", "Radiologi")];

  it("hanya menampilkan ruangan yang relevan dengan layanan yang tampil", () => {
    expect(ruanganDipakai(RUANGAN, kelompokkan([HB])).map((r) => r.id)).toEqual(["lab"]);
    expect(ruanganDipakai(RUANGAN, kelompokkan([INFUS, HB])).map((r) => r.id)).toEqual(["igd", "lab", "rad"]);
  });

  it("tetap menampilkan ruangan yang terlanjur ditautkan", () => {
    expect(ruanganDipakai(RUANGAN, kelompokkan([{ ...HB, ruanganIds: ["igd"] }])).map((r) => r.id)).toEqual(["igd", "lab"]);
  });

  it("memilah satu jenis beserta ruangan yang berlaku atau terlanjur tertaut", () => {
    const obat = baris("Morfin", { jenis: "obat", ruanganIds: ["igd"] });
    const semua = { baris: [obat, HB], ruangan: [...RUANGAN, ruang("depo", "Farmasi")] };
    expect(hanyaJenis(semua, "obat")).toEqual({ baris: [obat], ruangan: [ruang("igd", "IGD"), ruang("depo", "Farmasi")] });
    expect(hanyaJenis(semua, "bmhp").baris).toEqual([]);
  });

  it("meringkas tautan, layanan tanpa ruangan, dan ruangan tanpa layanan", () => {
    const hasil = ringkas(SEMUA, RUANGAN, susunPeta(SEMUA));
    expect(hasil).toMatchObject({ tautan: 2, barisKosong: [THORAX.id, JAHIT.id], ruanganKosong: ["rad"] });
    expect(hasil.perRuangan.get("lab")).toBe(1);
  });
});

describe("susunan ruangan", () => {
  const UNIT = [
    { id: "rs", nama: "RS", parentId: null, isRoot: true },
    { id: "ri", nama: "Rawat Inap", parentId: "rs", isRoot: false },
    { id: "paviliun", nama: "Paviliun", parentId: "ri", isRoot: false },
    { id: "a", nama: "Putar A", parentId: "b", isRoot: false },
    { id: "b", nama: "Putar B", parentId: "a", isRoot: false },
  ];
  const asal = (nama: string, organizationId: string) => ({ id: nama, kode: nama, nama, locationType: "Rawat_Inap", organizationId });

  it("menyebut jalur unit tanpa nama rumah sakit, dan mengurutkan per unit", () => {
    const hasil = susunRuangan(UNIT, [asal("Melati", "ri"), asal("VIP", "paviliun"), asal("Anggrek", "ri"), asal("Lobi", "rs")]);
    expect(hasil.map((r) => [r.unitNama, r.nama])).toEqual([
      ["Rawat Inap", "Anggrek"],
      ["Rawat Inap", "Melati"],
      ["Rawat Inap › Paviliun", "VIP"],
      ["RS", "Lobi"],
    ]);
  });

  it("tahan terhadap unit yang hilang atau saling menunjuk", () => {
    expect(susunRuangan(UNIT, [asal("X", "tidak-ada")])[0].unitNama).toBe("Tanpa unit");
    expect(susunRuangan(UNIT, [asal("Y", "a")])[0].unitNama).toBe("Putar B › Putar A");
  });
});
