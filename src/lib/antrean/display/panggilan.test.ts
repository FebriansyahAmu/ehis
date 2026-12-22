import { describe, expect, it } from "vitest";
import type { DisplayDTO, PanggilanDTO } from "@/lib/schemas/antrean/display";
import { jumlahMenunggu, panggilanBaru, panggilanTampil, panggilanUtama, teksUcapan } from "./panggilan";

const KINI = Date.parse("2026-12-23T02:00:00.000Z");
const lalu = (detik: number) => new Date(KINI - detik * 1000).toISOString();

const panggilan = (id: string, detik: number, ubah: Partial<PanggilanDTO> = {}): PanggilanDTO => ({
  id,
  nomor: "A-01",
  tahap: "Admisi",
  tujuan: "Loket 1",
  poli: null,
  panggilanKe: 1,
  masihDipanggil: true,
  dipanggilAt: lalu(detik),
  ...ubah,
});

const display = (daftar: PanggilanDTO[]): DisplayDTO => ({
  waktu: lalu(0),
  panggilan: daftar,
  menunggu: { Admisi: 3, Poli: 2, Farmasi: 1 },
});

describe("panggilanTampil", () => {
  const daftar = [panggilan("a", 30), panggilan("b", 10, { tahap: "Poli" }), panggilan("c", 5)];

  it("menyaring tahap dan menaruh yang terbaru di depan", () => {
    expect(panggilanTampil(daftar, "Admisi").map((p) => p.id)).toEqual(["c", "a"]);
    expect(panggilanTampil(daftar, "Semua").map((p) => p.id)).toEqual(["c", "b", "a"]);
  });

  it("menjumlahkan yang menunggu menurut tahap layar", () => {
    const { menunggu } = display([]);
    expect(jumlahMenunggu(menunggu, "Poli")).toBe(2);
    expect(jumlahMenunggu(menunggu, "Semua")).toBe(6);
  });
});

describe("panggilanUtama", () => {
  const dilayani = panggilan("c", 5, { masihDipanggil: false });

  it("mendahulukan nomor yang masih dipanggil", () => {
    expect(panggilanUtama([dilayani, panggilan("a", 30), panggilan("b", 60)])?.id).toBe("a");
  });

  it("bila semua sudah dilayani, menampilkan panggilan terakhir", () => {
    expect(panggilanUtama([dilayani])?.id).toBe("c");
    expect(panggilanUtama([])).toBeUndefined();
  });
});

describe("panggilanBaru", () => {
  it("hanya panggilan yang belum dikenal, dari yang paling dulu dipanggil", () => {
    const isi = display([panggilan("lama", 20), panggilan("dua", 2), panggilan("satu", 8)]);
    expect(panggilanBaru(new Set(["lama"]), isi).map((p) => p.id)).toEqual(["satu", "dua"]);
  });

  it("panggilan yang terlewat lebih dari satu menit tidak diumumkan lagi", () => {
    expect(panggilanBaru(new Set(), display([panggilan("basi", 61), panggilan("segar", 59)])).map((p) => p.id)).toEqual(["segar"]);
  });
});

describe("teksUcapan", () => {
  it("mengeja awalan dan membaca angka tanpa nol di depan", () => {
    expect(teksUcapan({ nomor: "JAN-013", tujuan: "Poli Jantung" })).toBe(
      "Nomor antrean, J, A, N, 13. Silakan menuju Poli Jantung.",
    );
  });

  it("mengganti tanda dan menjadi kata", () => {
    expect(teksUcapan({ nomor: "A-01", tujuan: "Poli Gigi & Mulut" })).toContain("Poli Gigi dan Mulut");
  });
});
