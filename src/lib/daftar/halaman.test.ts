import { beforeEach, describe, expect, it, vi } from "vitest";
import { muatDaftar, muatLanjutan, type DaftarHalaman, type Halaman, type SumberHalaman } from "./halaman";

type Butir = { id: string };

const ambil = vi.fn<SumberHalaman<Butir>["ambil"]>();
const sumber: SumberHalaman<Butir> = { kunci: "semua", sebutan: "butir", perHalaman: 25, ambil, idDari: ({ id }) => id };
const butir = (dari: number, banyak: number): Butir[] => Array.from({ length: banyak }, (_, i) => ({ id: `b-${dari + i}` }));
const halaman = (items: Butir[], cursor: string | null): Halaman<Butir> => ({ items, cursor });
const sinyal = new AbortController().signal;
const daftar = (jumlah: number, putaran: number): DaftarHalaman<Butir> => ({
  kunci: "semua",
  items: butir(0, jumlah),
  cursor: "b-lanjut",
  waktu: 0,
  putaran,
});
const batas = () => ambil.mock.calls.map(([{ limit, cursor }]) => [limit, cursor]);

beforeEach(() => {
  ambil.mockReset();
  ambil.mockImplementation(async ({ limit, cursor }) => {
    const dari = Number(cursor?.slice(2) ?? 0);
    return halaman(butir(dari, limit), `b-${dari + limit}`);
  });
});

describe("muatDaftar", () => {
  it("pertama kali memuat satu halaman", async () => {
    expect(await muatDaftar(sumber, null, sinyal)).toMatchObject({ kunci: "semua", cursor: "b-25", items: { length: 25 } });
    expect(batas()).toEqual([[25, undefined]]);
  });

  it("memuat ulang sebanyak yang sudah tampil, paling banyak 50 per permintaan", async () => {
    expect((await muatDaftar(sumber, daftar(75, 3), sinyal)).items).toHaveLength(75);
    expect(batas()).toEqual([[50, undefined], [25, "b-50"]]);
  });

  it("kembali ke satu halaman saat saringannya berganti", async () => {
    await muatDaftar({ ...sumber, kunci: "lain" }, daftar(75, 3), sinyal);
    expect(batas()).toEqual([[25, undefined]]);
  });

  it("berhenti saat server tidak punya halaman lagi", async () => {
    ambil.mockResolvedValue(halaman(butir(0, 3), null));
    expect(await muatDaftar(sumber, daftar(75, 3), sinyal)).toMatchObject({ items: { length: 3 }, cursor: null });
    expect(ambil).toHaveBeenCalledTimes(1);
  });

  it("tidak menelusuri lebih jauh dari yang diminta petugas saat hasilnya jarang", async () => {
    ambil.mockResolvedValue(halaman([], "b-900"));
    await muatDaftar(sumber, null, sinyal);
    expect(ambil).toHaveBeenCalledTimes(1);
    await muatDaftar(sumber, daftar(3, 2), sinyal);
    expect(ambil).toHaveBeenCalledTimes(3);
  });
});

describe("muatLanjutan", () => {
  it("menyambung halaman berikutnya tanpa butir ganda", async () => {
    ambil.mockResolvedValue(halaman(butir(24, 3), null));
    const hasil = await muatLanjutan(sumber, daftar(25, 1));
    expect(batas()).toEqual([[25, "b-lanjut"]]);
    expect(hasil.items.map(({ id }) => id).slice(-3)).toEqual(["b-24", "b-25", "b-26"]);
    expect(hasil).toMatchObject({ items: { length: 27 }, cursor: null, putaran: 2 });
  });
});
