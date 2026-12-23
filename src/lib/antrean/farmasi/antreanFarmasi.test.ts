import { describe, expect, it } from "vitest";
import { antreanUji, taskUji } from "@/lib/antrean/papan/contohUji";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { cariAntrean, cocokTahap, jumlahTahap, lamaDiFarmasi, susunAntreanFarmasi } from "./antreanFarmasi";

const jam = (menit: number) => new Date(Date.UTC(2026, 11, 23, 3, menit)).toISOString();
const antrean = (id: string, status: AntreanDTO["status"], menit: number, isi: Partial<AntreanDTO> = {}) =>
  antreanUji({ id, createdAt: jam(0), status, statusAt: jam(menit), ...isi });
const susun = (...daftar: AntreanDTO[]) => susunAntreanFarmasi(new Map(daftar.map((a) => [a.id, a])));
const urutan = (...daftar: AntreanDTO[]) => susun(...daftar).map((a) => [a.antrean.id, a.tahap]);

describe("antrean farmasi", () => {
  it("yang dipanggil di atas, lalu siap, telaah, dan selesai", () => {
    expect(
      urutan(
        antrean("selesai", "Selesai", 9, { tasks: [taskUji(7, jam(9))] }),
        antrean("telaah", "MenungguFarmasi", 1),
        antrean("siap", "DilayaniFarmasi", 2),
        antrean("dipanggil", "DipanggilFarmasi", 3),
        antrean("poli", "DilayaniPoli", 0),
      ),
    ).toEqual([["dipanggil", "dipanggil"], ["siap", "siap"], ["telaah", "telaah"], ["selesai", "selesai"]]);
  });

  it("pasien yang selesai tanpa ke farmasi tidak ikut tampil", () => {
    expect(urutan(antrean("poli", "Selesai", 5, { tasks: [taskUji(5, jam(5))] }))).toEqual([]);
  });

  it("di tahap yang sama: prioritas dahulu, lalu yang paling lama menunggu; selesai yang terbaru dahulu", () => {
    const selesai = (id: string, menit: number) => antrean(id, "Selesai", menit, { tasks: [taskUji(6, jam(menit))] });
    expect(
      susun(
        antrean("baru", "DilayaniFarmasi", 5),
        antrean("lama", "DilayaniFarmasi", 2),
        antrean("lansia", "DilayaniFarmasi", 8, { prioritas: true }),
        selesai("s1", 1),
        selesai("s2", 6),
      ).map((a) => a.antrean.id),
    ).toEqual(["lansia", "lama", "baru", "s2", "s1"]);
  });

  it("saringan berjalan tidak menghitung yang sudah selesai", () => {
    const daftar = susun(
      antrean("a", "DilayaniFarmasi", 1),
      antrean("b", "MenungguFarmasi", 1),
      antrean("c", "Selesai", 1, { tasks: [taskUji(7, jam(1))] }),
    );
    expect([jumlahTahap(daftar, "berjalan"), jumlahTahap(daftar, "siap"), jumlahTahap(daftar, "selesai")]).toEqual([2, 1, 1]);
    expect(daftar.filter((a) => cocokTahap(a, "telaah")).map((a) => a.antrean.id)).toEqual(["b"]);
  });

  it("dicari dari nomor farmasi atau nama pasien", () => {
    const pasien = { id: "p-1", noRm: "26120007", nama: "Siti Aminah" };
    const daftar = susun(
      antrean("a", "DilayaniFarmasi", 1, { nomorFarmasi: "G-05" }),
      antrean("b", "DilayaniFarmasi", 1, { nomorFarmasi: "H-01", pasien }),
    );
    const cari = (kata: string) => cariAntrean(daftar, kata).map((a) => a.antrean.id);
    expect([cari(" g-05 "), cari("aminah"), cari(" ")]).toEqual([["a"], ["b"], ["a", "b"]]);
  });

  it("lama menunggu dihitung sejak selesai di poli, bukan sejak status terakhir", () => {
    const [siap] = susun(antrean("a", "DilayaniFarmasi", 20, { tasks: [taskUji(5, jam(10))] }));
    const [selesai] = susun(antrean("b", "Selesai", 20, { tasks: [taskUji(7, jam(20))] }));
    expect(lamaDiFarmasi(siap, Date.parse(jam(35)))).toBe(25);
    expect(lamaDiFarmasi(selesai, Date.parse(jam(35)))).toBeNull();
  });
});
