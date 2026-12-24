import { describe, expect, it } from "vitest";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { depoLain, halanganNomorFarmasi, keadaanResep, type KeadaanKunjungan } from "./farmasi";

describe("keadaanResep", () => {
  it.each([
    [[], "tanpa"],
    [["Dibatalkan"], "tanpa"],
    [["Menunggu"], "menunggu"],
    [["Dikembalikan"], "menunggu"],
    [["Menunggu", "Ditelaah"], "disiapkan"],
    [["Selesai", "Menunggu"], "menunggu"],
    [["Selesai", "Dibatalkan"], "selesai"],
    [["Selesai", "Dikembalikan"], "selesai"],
  ])("%j → %s", (status, keadaan) => {
    expect(keadaanResep(status)).toBe(keadaan);
  });
});

describe("depoLain", () => {
  const RJ = { depoKode: "RJ", depoNama: "Depo Rawat Jalan" };
  const PUSAT = { depoKode: "PUSAT", depoNama: "Farmasi Pusat" };

  it.each([
    ["pos melayani semua depo", [PUSAT], [], null],
    ["obatnya di depo yang dilayani", [RJ], ["RJ"], null],
    ["obatnya di depo lain", [PUSAT], ["RJ"], "Farmasi Pusat"],
    ["salah satu obatnya di depo yang dilayani", [PUSAT, RJ], ["RJ"], null],
    ["resep lama tanpa kode depo", [{ depoKode: null, depoNama: "Farmasi" }], ["RJ"], null],
    ["belum ada obat yang disiapkan", [], ["RJ"], null],
  ])("%s", (_, disiapkan, dilayani, tempat) => {
    expect(depoLain(disiapkan, dilayani)).toBe(tempat);
  });
});

describe("halanganNomorFarmasi", () => {
  const halangan = (ubah: Partial<KeadaanKunjungan>) =>
    halanganNomorFarmasi({ status: "DilayaniPoli", untukHariIni: true, resep: "menunggu", ...ubah });

  it.each<StatusAntrean>(["DilayaniPoli", "MenungguFarmasi", "DilayaniFarmasi", "DipanggilFarmasi"])(
    "resep berjalan dan status %s boleh mengambil nomor",
    (status) => {
      expect(halangan({ status })).toBeNull();
      expect(halangan({ status, resep: "disiapkan" })).toBeNull();
    },
  );

  it.each<[string, Partial<KeadaanKunjungan>, string]>([
    ["antreannya dibatalkan", { status: "Batal" }, "gugur"],
    ["kode booking untuk hari lain", { untukHariIni: false }, "hariLain"],
    ["masih menunggu di poli", { status: "MenungguPoli" }, "belumDiperiksa"],
    ["poli belum memesan resep", { resep: "tanpa" }, "belumAdaResep"],
    ["obatnya sudah diserahkan", { status: "Selesai", resep: "selesai" }, "sudahDiserahkan"],
    ["antreannya sudah ditutup lalu ada resep baru", { status: "Selesai" }, "sudahDitutup"],
  ])("ditolak bila %s", (_, ubah, alasan) => {
    expect(halangan(ubah)).toBe(alasan);
  });
});
