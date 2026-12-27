import { describe, expect, it } from "vitest";
import { perubahanAkun, selisih } from "./riwayat";

const LAMA = { username: "dewi", roles: ["Perawat", "Kasir"], status: "Active" as const };

describe("perubahanAkun", () => {
  it("hanya mencatat yang benar-benar berubah", () => {
    expect(perubahanAkun(LAMA, { username: "dewi", roles: ["Kasir", "Perawat"], status: "Active" })).toEqual([]);
    expect(perubahanAkun(LAMA, {})).toEqual([]);
  });

  it("menyimpan isi sebelum dan sesudah, dan alasannya hanya di perubahan status", () => {
    const hasil = perubahanAkun(LAMA, { username: "dewi.l", roles: ["Perawat"], status: "Suspended", alasan: "Cuti panjang" });
    expect(hasil).toEqual([
      { jenis: "username", sebelum: ["dewi"], sesudah: ["dewi.l"] },
      { jenis: "peran", sebelum: ["Perawat", "Kasir"], sesudah: ["Perawat"] },
      { jenis: "status", sebelum: ["Active"], sesudah: ["Suspended"], alasan: "Cuti panjang" },
    ]);
  });

  it("kata sandi tidak pernah ikut tercatat", () => {
    const hasil = perubahanAkun(LAMA, { password: "ruang-kerja-7" });
    expect(hasil).toEqual([{ jenis: "kata_sandi", sebelum: [], sesudah: [] }]);
    expect(JSON.stringify(hasil)).not.toContain("ruang-kerja-7");
  });
});

it("selisih memisahkan yang ditambah dan yang dilepas", () => {
  expect(selisih(["IGD", "ICU"], ["ICU", "Farmasi"])).toEqual({ ditambah: ["Farmasi"], dilepas: ["IGD"] });
});
