import { describe, expect, it, vi } from "vitest";
import { makeSimpananTetap } from "./simpananTetap";

const tunggu = () => new Promise((lanjut) => setTimeout(lanjut, 0));

describe("simpanan tetap", () => {
  it("mengambil tiap kunci satu kali walaupun diminta bersamaan", async () => {
    const ambil = vi.fn(async (kunci: string) => `isi ${kunci}`);
    const simpanan = makeSimpananTetap(ambil);
    simpanan.lengkapi(["a", "b"]);
    simpanan.lengkapi(["a"]);
    await tunggu();
    simpanan.lengkapi(["a", "b"]);
    expect(ambil).toHaveBeenCalledTimes(2);
    expect(simpanan.baca()).toEqual({ a: { data: "isi a", galat: null }, b: { data: "isi b", galat: null } });
  });

  it("kunci yang gagal diambil lagi saat diminta ulang, dan galatnya hilang selama dimuat", async () => {
    const ambil = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("putus")).mockResolvedValue("pulih");
    const simpanan = makeSimpananTetap(ambil);
    simpanan.lengkapi(["a"]);
    await tunggu();
    expect(simpanan.baca().a.galat).toEqual(new Error("putus"));
    simpanan.lengkapi(["a"]);
    expect(simpanan.baca().a).toEqual({ data: null, galat: null });
    await tunggu();
    expect(simpanan.baca().a.data).toBe("pulih");
  });

  it("mengabari pendengar dengan peta baru, dan berhenti sesudah dilepas", async () => {
    const simpanan = makeSimpananTetap(async () => 1);
    const kabari = vi.fn();
    const lepas = simpanan.langganan(kabari);
    const awal = simpanan.baca();
    simpanan.lengkapi(["a"]);
    await tunggu();
    expect(kabari).toHaveBeenCalledTimes(1);
    expect(simpanan.baca()).not.toBe(awal);
    lepas();
    simpanan.lengkapi(["b"]);
    await tunggu();
    expect(kabari).toHaveBeenCalledTimes(1);
  });
});
