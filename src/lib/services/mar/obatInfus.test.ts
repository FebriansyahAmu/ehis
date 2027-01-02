import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/mar/marDal", () => ({}));

import { parseClientDateTime } from "@/lib/time/rsTime";
import { obatTanpaVolume } from "./obatInfus";

const jam = (teks: string) => parseClientDateTime(teks)!;
const HARI = { mulaiAt: jam("2027-01-02T07:00"), akhirAt: jam("2027-01-03T07:00") };
const dosis = (id: string, lain: object = {}) => ({
  id, resepItemId: id, namaObat: `Obat ${id}`, tanggal: "2027-01-02", shift: "Pagi", jadwal: "08:00", status: "Diberikan", waktuPemberian: "08:10", cairan: [], ...lain,
});
const daftar = async (...baris: object[]) => {
  const listInfus = vi.fn(async () => baris);
  const hasil = await obatTanpaVolume(["k-1"], HARI, undefined, { listInfus } as never);
  return { nama: hasil.map(({ nama }) => nama), hasil, listInfus };
};

describe("obat infus tanpa volume cairan", () => {
  it("hanya yang diberikan dan volumenya belum diisi", async () => {
    const { nama, hasil } = await daftar(dosis("a"), dosis("b", { cairan: [{ id: "c" }] }), dosis("c", { status: "Ditunda", waktuPemberian: null }));
    expect(nama).toEqual(["Obat a"]);
    expect(hasil[0].pada).toEqual(jam("2027-01-02T08:10"));
  });

  it("catatan yang sudah diperbaiki tidak dihitung", async () => {
    expect((await daftar(dosis("a"), { ...dosis("a", { status: "Ditunda" }), id: "a-2" })).nama).toEqual([]);
  });

  it("dosis shift malam sesudah tengah malam masuk ke hari lembarnya", async () => {
    const malam = (id: string, tanggal: string) => dosis(id, { tanggal, shift: "Malam", jadwal: "02:00", waktuPemberian: "02:05" });
    const { nama, listInfus } = await daftar(malam("kemarin", "2027-01-01"), malam("hari-ini", "2027-01-02"));
    expect(nama).toEqual(["Obat hari-ini"]);
    expect(listInfus).toHaveBeenCalledWith(["k-1"], ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"], undefined);
  });
});
