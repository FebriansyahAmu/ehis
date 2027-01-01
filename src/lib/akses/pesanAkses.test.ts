import { describe, expect, it } from "vitest";
import { aksesDitutup, pesanAkses, type KeadaanBilah } from "./pesanAkses";

const pesan = (keadaan: KeadaanBilah, bisaDarurat = true) => pesanAkses({ keadaan, area: "Intensif", bisaDarurat }, "18.30");

describe("keterangan akses di rekam medis", () => {
  it("diam saat petugas berhak penuh", () => {
    expect(pesan("penuh")).toBeNull();
  });

  it("menyebut tempat pasien dan batas waktunya", () => {
    expect(pesan("susulan")?.isi).toContain("pindah ke Perawatan Intensif. Catatan Anda bisa dilengkapi sampai 18.30");
    expect(pesan("darurat")?.isi).toContain("sampai 18.30");
    expect(pesan("dicatat")?.isi).toContain("Anda masih bisa menulis");
  });

  it("menyebut akses yang sudah berakhir, bukan keterangan yang lama", () => {
    const ditutup = aksesDitutup({ kunjunganId: "k-1", area: "Intensif", bisaDarurat: true });
    expect(ditutup).toMatchObject({ keadaan: "ditutup", bisaDarurat: true, susulan: [] });
    expect(pesanAkses(ditutup, "")?.judul).toBe("Akses Anda sudah berakhir");
  });

  it("membedakan pasien yang masih dirawat dari yang sudah pulang", () => {
    expect(pesan("baca")?.isi).toMatch(/^Pasien dirawat di/);
    expect(pesan("baca", false)?.isi).toMatch(/^Pasien terakhir dirawat di/);
  });
});
