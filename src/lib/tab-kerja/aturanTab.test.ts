import { describe, expect, it } from "vitest";
import {
  MAKS_KLINIS, MAKS_TAB, bacaSimpanan, buangTab, catatAlamat, kenaliPasien, kunciAlamat, namaiTab, tabPengganti, tulisSimpanan, unitKlinis, type TabKerja,
} from "./aturanTab";

const PASIEN = "/ehis-registration/pasien";
const RESEP = "/ehis-care/farmasi";
const CARE = "/ehis-care";
const UUID = "3f0e8a52-6b1d-4c57-9d0e-1a2b3c4d5e6f";

const buka = (...alamat: string[]): readonly TabKerja[] =>
  alamat.reduce<readonly TabKerja[]>((tabs, url, i) => catatAlamat(tabs, url, i + 1), []);
const id = (tabs: readonly TabKerja[]) => tabs.map((t) => t.id);

describe("kunciAlamat", () => {
  it("mengenali modul dari bagian pertama alamat", () => {
    expect(kunciAlamat("/ehis-antrian")).toBe("modul:antrian");
    expect(kunciAlamat("/ehis-antrian/antrean?tanggal=2026-12-25")).toBe("modul:antrian");
  });

  it("menaruh halaman kunjungan di tab pasiennya", () => {
    expect(kunciAlamat(`${PASIEN}/26120001?antrean=a1`)).toBe("pasien:26120001");
    expect(kunciAlamat(`${PASIEN}/26120001/kunjungan/k1`)).toBe("pasien:26120001");
  });

  it("menganggap daftar pasien sebagai halaman modul Registrasi", () => {
    expect(kunciAlamat(PASIEN)).toBe("modul:registration");
  });

  it("memberi tiap resep tabnya sendiri, terpisah dari halaman farmasi", () => {
    expect(kunciAlamat(`${RESEP}/r1?tanpa-nomor=1`)).toBe("klinis:farmasi/r1");
    expect(kunciAlamat(`${RESEP}?tab=bmhp`)).toBe("modul:care");
  });

  it("memakai satu tab untuk satu kunjungan, dari halaman mana pun dibuka", () => {
    const halaman = ["igd", "rawat-inap", "intensif"].map((unit) => `${CARE}/${unit}/${UUID}`);
    const [tab, ...lain] = buka(...halaman);
    expect(lain).toEqual([]);
    expect(tab.url).toBe(halaman[2]);
    expect(unitKlinis(tab)).toBe("intensif");
  });

  it("memberi tiap kunjungan dan order penunjang tabnya sendiri", () => {
    for (const unit of ["igd", "rawat-inap", "intensif", "rawat-jalan"]) {
      expect(kunciAlamat(`${CARE}/${unit}/${UUID}`)).toBe(`klinis:kunjungan/${UUID}`);
      expect(kunciAlamat(`${CARE}/${unit}?tab=menunggu`)).toBe("modul:care");
    }
    for (const unit of ["laboratorium", "radiologi"]) {
      expect(kunciAlamat(`${CARE}/${unit}/${UUID}`)).toBe(`klinis:${unit}/${UUID}`);
      expect(kunciAlamat(`${CARE}/${unit}`)).toBe("modul:care");
    }
  });

  it("menganggap jawaban konsultasi sebagai halaman modul Care", () => {
    expect(kunciAlamat(`${CARE}/rawat-jalan/konsultasi/k1`)).toBe("modul:care");
  });

  it("menolak alamat di luar modul", () => {
    for (const url of ["/", "https://contoh.id/ehis-antrian", "//ehis-antrian", "javascript:alert(1)"]) {
      expect(kunciAlamat(url)).toBeNull();
    }
  });
});

describe("catatAlamat", () => {
  it("membuat satu tab per modul dan mengingat halaman terakhirnya", () => {
    const tabs = buka("/ehis-antrian", `${PASIEN}/1`, "/ehis-antrian/antrean?tanggal=2026-12-24");
    expect(id(tabs)).toEqual(["modul:antrian", "pasien:1"]);
    expect(tabs[0].url).toBe("/ehis-antrian/antrean?tanggal=2026-12-24");
  });

  it("mengganti tab yang paling lama tidak dibuka saat penuh", () => {
    const penuh = buka("/ehis-antrian", ...Array.from({ length: MAKS_TAB - 1 }, (_, i) => `${PASIEN}/${i + 1}`));
    const dipakaiLagi = catatAlamat(penuh, "/ehis-antrian", 50);
    const tabs = catatAlamat(dipakaiLagi, `${PASIEN}/99`, 51);
    expect(tabs).toHaveLength(MAKS_TAB);
    expect(id(tabs)).toContain("modul:antrian");
    expect(id(tabs)).not.toContain("pasien:1");
    expect(id(tabs).at(-1)).toBe("pasien:99");
  });

  it("tidak pernah menutup sendiri tab yang punya isian belum disimpan", () => {
    const penuh = buka(...Array.from({ length: MAKS_TAB }, (_, i) => `${PASIEN}/${i + 1}`));
    const tabs = catatAlamat(penuh, `${PASIEN}/99`, 50, new Set(["pasien:1", "pasien:2"]));
    expect(tabs).toHaveLength(MAKS_TAB);
    expect(id(tabs).slice(0, 3)).toEqual(["pasien:1", "pasien:2", "pasien:4"]);
  });

  it("melewati batas bila semua tab punya isian, lalu kembali ke batas sesudah disimpan", () => {
    const penuh = buka(...Array.from({ length: MAKS_TAB }, (_, i) => `${PASIEN}/${i + 1}`));
    const lebih = catatAlamat(penuh, `${PASIEN}/99`, 50, new Set(id(penuh)));
    expect(lebih).toHaveLength(MAKS_TAB + 1);
    expect(id(catatAlamat(lebih, `${PASIEN}/100`, 51))).toHaveLength(MAKS_TAB);
  });

  it("membatasi rekam medis yang terbuka bersamaan tanpa menutup tab lain", () => {
    const penuh = buka("/ehis-care/farmasi", ...Array.from({ length: MAKS_KLINIS }, (_, i) => `${RESEP}/r${i + 1}`));
    expect(penuh).toHaveLength(MAKS_KLINIS + 1);
    expect(id(catatAlamat(penuh, `${RESEP}/r9`, 50))).toEqual([
      "modul:care", "klinis:farmasi/r2", "klinis:farmasi/r3", "klinis:farmasi/r4", "klinis:farmasi/r9",
    ]);
    expect(id(catatAlamat(penuh, `${RESEP}/r9`, 50, new Set(["klinis:farmasi/r1"])))).toContain("klinis:farmasi/r1");
  });

  it("menghitung semua unit dalam satu batas rekam medis", () => {
    const unit = ["igd/k1", "rawat-inap/k2", "laboratorium/k1", "radiologi/k1"].map((u) => `${CARE}/${u}`);
    expect(id(catatAlamat(buka(...unit), `${RESEP}/r1`, 50))).toEqual([
      "klinis:kunjungan/k2", "klinis:laboratorium/k1", "klinis:radiologi/k1", "klinis:farmasi/r1",
    ]);
  });

  it("mengabaikan alamat di luar modul", () => {
    const tabs = buka("/ehis-antrian");
    expect(catatAlamat(tabs, "/", 9)).toBe(tabs);
  });
});

describe("kenaliPasien", () => {
  const siti = { nama: "Siti", noRm: "26120001" };

  it("menyatukan tab pasien yang dibuka lewat UUID dan lewat No. RM", () => {
    const tabs = kenaliPasien(buka(`${PASIEN}/${UUID}`, "/ehis-antrian", `${PASIEN}/26120001/kunjungan/k1`), UUID, siti);
    expect(id(tabs)).toEqual([`pasien:${UUID}`, "modul:antrian"]);
    expect(tabs[0]).toMatchObject({ url: `${PASIEN}/26120001/kunjungan/k1`, dibuka: 3, pasien: siti });
    expect(id(catatAlamat(tabs, `${PASIEN}/26120001`, 4))).toHaveLength(2);
  });

  it("tidak membuka tab baru untuk pasien yang tidak punya tab", () => {
    const tabs = buka("/ehis-antrian");
    expect(kenaliPasien(tabs, UUID, siti)).toBe(tabs);
  });
});

describe("namaiTab", () => {
  const siti = { nama: "Siti", noRm: "26120001" };

  it("menamai hanya tab dengan alamat yang sama", () => {
    const tabs = namaiTab(buka(`${RESEP}/r1`, `${RESEP}/r2`), `${RESEP}/r2`, siti);
    expect(tabs.map((t) => t.pasien)).toEqual([undefined, siti]);
    expect(namaiTab(tabs, `${RESEP}/r2`, { ...siti })).toBe(tabs);
    expect(namaiTab(tabs, `${RESEP}/r3`, siti)).toBe(tabs);
  });
});

describe("menutup tab", () => {
  it("berpindah ke tab yang terakhir dibuka", () => {
    const tabs = buka("/ehis-antrian", `${PASIEN}/1`, `${PASIEN}/2`, "/ehis-antrian");
    expect(tabPengganti(tabs, "modul:antrian")?.id).toBe("pasien:2");
    expect(id(buangTab(tabs, "pasien:1"))).toEqual(["modul:antrian", "pasien:2"]);
  });

  it("mempertahankan tab terakhir", () => {
    const tabs = buka("/ehis-antrian");
    expect(buangTab(tabs, "modul:antrian")).toBe(tabs);
    expect(tabPengganti(tabs, "modul:antrian")).toBeNull();
  });
});

describe("simpanan", () => {
  it("tidak memuat nama pasien maupun parameter alamat", () => {
    const tabs = kenaliPasien(buka(`${PASIEN}/${UUID}?cari=Siti`), UUID, { nama: "Siti", noRm: "26120001" });
    const teks = tulisSimpanan(tabs);
    expect(teks).not.toContain("Siti");
    expect(bacaSimpanan(teks)).toMatchObject([{ url: `${PASIEN}/${UUID}`, kunci: [`pasien:${UUID}`, "pasien:26120001"] }]);
  });

  it("menyimpan No. RM tetapi bukan nama untuk tab resep", () => {
    const teks = tulisSimpanan(namaiTab(buka(`${RESEP}/r1`), `${RESEP}/r1`, { nama: "Siti", noRm: "26120001" }));
    expect(teks).not.toContain("Siti");
    expect(bacaSimpanan(teks)[0].pasien).toEqual({ noRm: "26120001" });
  });

  it("membuang isi yang rusak atau alamat yang tidak cocok dengan tabnya", () => {
    expect(bacaSimpanan(null)).toEqual([]);
    expect(bacaSimpanan("bukan json")).toEqual([]);
    expect(bacaSimpanan('{"id":"x"}')).toEqual([]);
    const sah = { id: "modul:antrian", kunci: ["modul:antrian"], url: "/ehis-antrian", dibuka: 1 };
    const isi = [sah, { ...sah, url: "https://contoh.id" }, { ...sah, url: "/ehis-billing" }, { ...sah, kunci: "x" }, { ...sah, pasien: "Siti" }, null];
    expect(bacaSimpanan(JSON.stringify(isi))).toEqual([sah]);
  });
});
