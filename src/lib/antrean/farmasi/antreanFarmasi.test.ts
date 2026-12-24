import { describe, expect, it } from "vitest";
import { antreanUji, posUji, taskUji } from "@/lib/antrean/papan/contohUji";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import {
  antreanPerKunjungan,
  belumAmbilNomor,
  cariAntrean,
  cocokTahap,
  jumlahTahap,
  lamaDiFarmasi,
  lamaTanpaNomor,
  obatDiDepoLain,
  susunAntreanFarmasi,
  tahanTelaah,
  waktuSelesaiPoli,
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

describe("obat disiapkan di depo lain", () => {
  const pos = { ...posUji([]), depo: [{ id: "d-1", kode: "RJ", nama: "Apotek RJ" }] };
  const resep = (depoKode: string | null, status = "Ditelaah") => ({ status, depoKode, depoNama: `Depo ${depoKode}` });

  it("hanya bila posnya dibatasi dan tidak ada satu pun obat yang disiapkan di sana", () => {
    expect(obatDiDepoLain([resep("RI")], pos)).toBe("Depo RI");
    expect(obatDiDepoLain([resep("RI"), resep("RJ")], pos)).toBeNull();
    expect(obatDiDepoLain([resep("RI")], posUji([]))).toBeNull();
    expect(obatDiDepoLain([resep("RI")], undefined)).toBeNull();
  });

  it("resep yang belum ditelaah mengikuti depo tujuannya, resep tanpa depo tidak menahan panggilan", () => {
    expect(obatDiDepoLain([resep("RI", "Diterima")], pos)).toBe("Depo RI");
    expect(obatDiDepoLain([resep("RI", "Selesai")], pos)).toBeNull();
    expect(obatDiDepoLain([resep(null)], pos)).toBeNull();
    expect(obatDiDepoLain([], pos)).toBeNull();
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

  it.each<[string, AntreanDTO | undefined, boolean]>([
    ["Diterima", antrean("a", "MenungguFarmasi", 1, { nomorFarmasi: null }), true],
    ["Diterima", antrean("a", "DilayaniPoli", 1, { nomorFarmasi: null }), true],
    ["Diterima", antrean("a", "MenungguFarmasi", 1), false],
    ["Diterima", undefined, false],
    ["Ditelaah", antrean("a", "DilayaniFarmasi", 1, { nomorFarmasi: null }), false],
    ["Selesai", antrean("a", "MenungguFarmasi", 1, { nomorFarmasi: null }), false],
  ])("telaah resep %s ditahan hanya bila pasiennya belum bernomor", (status, milikPasien, ditahan) => {
    expect(tahanTelaah(status, milikPasien)).toBe(ditahan);
  });

  it("waktu selesai poli kosong selama pasien masih diperiksa", () => {
    expect(waktuSelesaiPoli(antrean("a", "DilayaniPoli", 5))).toBeNull();
    expect(waktuSelesaiPoli(antrean("b", "DilayaniFarmasi", 9, { tasks: [taskUji(5, jam(3))] }))).toBe(jam(3));
  });

  it("diingatkan 30 menit sejak selesai di poli, bukan sejak status terakhirnya berubah", () => {
    const selesaiPoli = (menit: number) => ({ nomorFarmasi: null, tasks: [taskUji(5, jam(menit))] });
    const daftar = [
      antrean("lama", "DilayaniFarmasi", 25, selesaiPoli(0)),
      antrean("baru", "MenungguFarmasi", 1, selesaiPoli(1)),
      antrean("bernomor", "MenungguFarmasi", 0, { tasks: [taskUji(5, jam(0))] }),
      antrean("masih di poli", "DilayaniPoli", 0, { nomorFarmasi: null }),
    ];
    expect(lamaTanpaNomor(daftar, Date.parse(jam(30))).map((a) => a.id)).toEqual(["lama"]);
  });

  it("antrean dicari menurut kunjungannya, yang belum didaftarkan dilewati", () => {
    const terdaftar = antrean("a", "DilayaniPoli", 1, { kunjunganId: "k-1" });
    const peta = antreanPerKunjungan([terdaftar, antrean("b", "MenungguAdmisi", 1)]);
    expect([...peta]).toEqual([["k-1", terdaftar]]);
  });
});
