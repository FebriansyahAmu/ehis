import { describe, expect, it } from "vitest";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";
import {
  depoLain,
  depoSeurutan,
  halanganNomorFarmasi,
  keadaanResep,
  posMelayani,
  type KeadaanKunjungan,
} from "./farmasi";

const obat = (depoKode: string | null, depoNama = "Farmasi", status = "Ditelaah") => ({ status, depoKode, depoNama });
const RJ = obat("RJ", "Depo Rawat Jalan");
const PUSAT = obat("PUSAT", "Farmasi Pusat");
const RJ_BELUM_DITELAAH = { ...RJ, status: "Diterima" };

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
  it.each([
    ["pos melayani semua depo", [PUSAT], [], null],
    ["obatnya di depo yang dilayani", [RJ], ["RJ"], null],
    ["obatnya di depo lain", [PUSAT], ["RJ"], "Farmasi Pusat"],
    ["salah satu obatnya di depo yang dilayani", [PUSAT, RJ], ["RJ"], null],
    ["resep lama tanpa kode depo", [obat(null)], ["RJ"], null],
    ["yang sudah ditelaah menentukan, bukan yang masih menunggu", [RJ_BELUM_DITELAAH, PUSAT], ["RJ"], "Farmasi Pusat"],
    ["belum ada yang ditelaah, resepnya untuk depo yang dilayani", [RJ_BELUM_DITELAAH], ["RJ"], null],
    ["belum ada yang ditelaah, resepnya untuk depo lain", [RJ_BELUM_DITELAAH], ["PUSAT"], "Depo Rawat Jalan"],
    ["tidak ada resep berjalan", [{ ...PUSAT, status: "Dikembalikan" }], ["RJ"], null],
  ])("%s", (_, resep, dilayani, tempat) => {
    expect(depoLain(resep, dilayani)).toBe(tempat);
  });
});

const pos = (...depoPerPos: string[][]) => depoPerPos.map((depo, i) => ({ id: `pos-${i + 1}`, depo }));

describe("posMelayani", () => {
  it.each([
    ["pos depo pasien dan pos semua depo", [RJ], ["pos-1", "pos-3"]],
    ["resep yang belum ditelaah memakai depo tujuannya", [RJ_BELUM_DITELAAH], ["pos-1", "pos-3"]],
    ["resepnya dikembalikan ke dokter → semua pos", [{ ...RJ, status: "Dikembalikan" }], ["pos-1", "pos-2", "pos-3"]],
  ])("%s", (_, resep, id) => {
    expect(posMelayani(resep, pos(["RJ"], ["PUSAT"], [])).map((p) => p.id)).toEqual(id);
  });
});

describe("depoSeurutan", () => {
  it.each([
    ["satu pos per depo → hanya depo pasien", [RJ], [["RJ"], ["PUSAT"]], ["RJ"]],
    ["pos melayani dua depo → keduanya satu urutan", [RJ], [["RJ", "LANTAI-2"], ["PUSAT"]], ["RJ", "LANTAI-2"]],
    ["obat di dua depo → urutan kedua posnya", [RJ, PUSAT], [["RJ"], ["PUSAT"]], ["RJ", "PUSAT"]],
    ["ada pos yang melayani semua depo → satu urutan", [RJ], [["RJ"], []], []],
    ["tidak ada pos untuk depo pasien → satu urutan", [RJ], [["PUSAT"]], []],
    ["belum ada pos farmasi", [RJ], [], []],
  ])("%s", (_, resep, depoPerPos, depo) => {
    expect(depoSeurutan(resep, pos(...depoPerPos))).toEqual(depo);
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
