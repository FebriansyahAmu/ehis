import { describe, expect, it } from "vitest";
import { antreanUji, taskUji } from "@/lib/antrean/papan/contohUji";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import {
  antreanPerKunjungan,
  belumAmbilNomor,
  cariAntrean,
  cocokTahap,
  jumlahTahap,
  lamaDiFarmasi,
  susunAntreanFarmasi,
} from "./antreanFarmasi";

const jam = (menit: number) => new Date(Date.UTC(2026, 11, 23, 3, menit)).toISOString();
const antrean = (id: string, status: AntreanDTO["status"], menit: number, isi: Partial<AntreanDTO> = {}) =>
  antreanUji({ id, createdAt: jam(0), status, statusAt: jam(menit), nomorFarmasi: "FA-001", ...isi });
const susun = (...daftar: AntreanDTO[]) => susunAntreanFarmasi(new Map(daftar.map((a) => [a.id, a])));
const urutan = (...daftar: AntreanDTO[]) => susun(...daftar).map((a) => [a.antrean.id, a.tahap]);

describe("antrean farmasi", () => {
  it("yang dipanggil di atas, lalu siap, telaah, dan selesai", () => {
    expect(
      urutan(
        antrean("selesai", "Selesai", 9),
        antrean("telaah", "MenungguFarmasi", 1),
        antrean("siap", "DilayaniFarmasi", 2),
        antrean("dipanggil", "DipanggilFarmasi", 3),
      ),
    ).toEqual([["dipanggil", "dipanggil"], ["siap", "siap"], ["telaah", "telaah"], ["selesai", "selesai"]]);
  });

  it("pasien yang belum mengambil nomor tidak ikut tampil", () => {
    const tanpaNomor = { nomorFarmasi: null };
    expect(urutan(antrean("a", "MenungguFarmasi", 1, tanpaNomor), antrean("b", "Selesai", 1, tanpaNomor))).toEqual([]);
  });

  it("di tahap yang sama: prioritas dahulu, lalu nomor terkecil; selesai yang terbaru dahulu", () => {
    expect(
      susun(
        antrean("kedua", "DilayaniFarmasi", 2, { nomorFarmasi: "FA-010" }),
        antrean("pertama", "DilayaniFarmasi", 5, { nomorFarmasi: "FA-009" }),
        antrean("lansia", "DilayaniFarmasi", 8, { nomorFarmasi: "FA-011", prioritas: true }),
        antrean("s1", "Selesai", 1),
        antrean("s2", "Selesai", 6),
      ).map((a) => a.antrean.id),
    ).toEqual(["lansia", "pertama", "kedua", "s2", "s1"]);
  });

  it("saringan berjalan tidak menghitung yang sudah selesai", () => {
    const daftar = susun(
      antrean("a", "DilayaniFarmasi", 1),
      antrean("b", "MenungguFarmasi", 1),
      antrean("c", "Selesai", 1),
    );
    expect([jumlahTahap(daftar, "berjalan"), jumlahTahap(daftar, "siap"), jumlahTahap(daftar, "selesai")]).toEqual([2, 1, 1]);
    expect(daftar.filter((a) => cocokTahap(a, "telaah")).map((a) => a.antrean.id)).toEqual(["b"]);
  });

  it("dicari dari nomor farmasi atau nama pasien", () => {
    const pasien = { id: "p-1", noRm: "26120007", nama: "Siti Aminah" };
    const daftar = susun(
      antrean("a", "DilayaniFarmasi", 1, { nomorFarmasi: "FA-005" }),
      antrean("b", "DilayaniFarmasi", 1, { nomorFarmasi: "FA-011", pasien }),
    );
    const cari = (kata: string) => cariAntrean(daftar, kata).map((a) => a.antrean.id);
    expect([cari(" fa-005 "), cari("aminah"), cari(" ")]).toEqual([["a"], ["b"], ["a", "b"]]);
  });

  it("lama menunggu dihitung sejak selesai di poli, bukan sejak status terakhir", () => {
    const [siap] = susun(antrean("a", "DilayaniFarmasi", 20, { tasks: [taskUji(5, jam(10))] }));
    const [selesai] = susun(antrean("b", "Selesai", 20, { tasks: [taskUji(7, jam(20))] }));
    expect(lamaDiFarmasi(siap, Date.parse(jam(35)))).toBe(25);
    expect(lamaDiFarmasi(selesai, Date.parse(jam(35)))).toBeNull();
  });
});

describe("resep tanpa nomor antrean", () => {
  it.each<[AntreanDTO["status"], string | null, boolean]>([
    ["DilayaniPoli", null, true],
    ["MenungguFarmasi", null, true],
    ["DilayaniFarmasi", null, true],
    ["MenungguFarmasi", "FA-001", false],
    ["MenungguPoli", null, false],
    ["Selesai", null, false],
    ["Batal", null, false],
  ])("status %s dengan nomor %s → belum ambil nomor: %s", (status, nomorFarmasi, belum) => {
    expect(belumAmbilNomor(antrean("a", status, 1, { nomorFarmasi }))).toBe(belum);
  });

  it("antrean dicari menurut kunjungannya, yang belum didaftarkan dilewati", () => {
    const terdaftar = antrean("a", "DilayaniPoli", 1, { kunjunganId: "k-1" });
    const peta = antreanPerKunjungan([terdaftar, antrean("b", "MenungguAdmisi", 1)]);
    expect([...peta]).toEqual([["k-1", terdaftar]]);
  });
});
