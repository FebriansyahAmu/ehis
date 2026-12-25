import { beforeEach, describe, expect, it, vi } from "vitest";

const cari = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/patients", () => ({ searchPatients: cari }));

import { SARINGAN_AWAL, kunciDaftar, muatDaftar, muatLanjutan, type DaftarPasien } from "./daftarPasien";

const pasien = (dari: number, banyak: number) => Array.from({ length: banyak }, (_, i) => ({ id: `p-${dari + i}` })) as DaftarPasien["items"];
const sinyal = new AbortController().signal;
const daftar = (jumlah: number, kunci = kunciDaftar(SARINGAN_AWAL)): DaftarPasien => ({
  kunci,
  items: pasien(0, jumlah),
  cursor: "p-lanjut",
  waktu: 0,
});
const batas = () => cari.mock.calls.map(([p]) => [p.limit, p.cursor]);

beforeEach(() => {
  cari.mockReset();
  cari.mockImplementation(async ({ limit, cursor }: { limit: number; cursor?: string }) => {
    const dari = Number(cursor?.slice(2) ?? 0);
    return { items: pasien(dari, limit), cursor: `p-${dari + limit}` };
  });
});

describe("muatDaftar", () => {
  it("pertama kali memuat satu halaman tanpa saringan bawaan", async () => {
    const hasil = await muatDaftar(SARINGAN_AWAL, null, sinyal);
    expect(hasil).toMatchObject({ kunci: kunciDaftar(SARINGAN_AWAL), cursor: "p-25" });
    expect(cari.mock.calls[0][0]).toMatchObject({ q: undefined, penjamin: undefined, saring: undefined, urut: "terbaru", ringkas: "1" });
  });

  it("memuat ulang sebanyak yang sudah tampil, paling banyak 50 per permintaan", async () => {
    const hasil = await muatDaftar(SARINGAN_AWAL, daftar(75), sinyal);
    expect(batas()).toEqual([[50, undefined], [25, "p-50"]]);
    expect(hasil.items).toHaveLength(75);
  });

  it("saringan yang berganti kembali ke satu halaman", async () => {
    await muatDaftar({ ...SARINGAN_AWAL, penjamin: "BPJS" }, daftar(75), sinyal);
    expect(batas()).toEqual([[25, undefined]]);
  });

  it("berhenti saat server tidak punya halaman lagi", async () => {
    cari.mockResolvedValue({ items: pasien(0, 3), cursor: null });
    const hasil = await muatDaftar(SARINGAN_AWAL, daftar(75), sinyal);
    expect(hasil).toMatchObject({ items: { length: 3 }, cursor: null });
    expect(cari).toHaveBeenCalledTimes(1);
  });
});

describe("muatLanjutan", () => {
  it("menyambung halaman berikutnya tanpa pasien ganda", async () => {
    cari.mockResolvedValue({ items: pasien(24, 3), cursor: null });
    const hasil = await muatLanjutan(SARINGAN_AWAL, daftar(25));
    expect(batas()).toEqual([[25, "p-lanjut"]]);
    expect(hasil.items.map((p) => p.id).slice(-3)).toEqual(["p-24", "p-25", "p-26"]);
    expect(hasil.items).toHaveLength(27);
  });
});
