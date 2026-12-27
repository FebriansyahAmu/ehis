import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/authDal", () => ({ findKeadaan: vi.fn() }));

import { makePeriksaSesi, UMUR_KEADAAN_MS } from "./periksaSesi";

const SESI = { sub: "u1", tokenVersion: 3 };

function bangun(awal: { status: "Active" | "Suspended" | "Locked"; tokenVersion: number } | null) {
  const db = { isi: awal };
  let waktu = 1_000;
  const ambil = vi.fn(async () => db.isi);
  return { db, ambil, maju: (ms: number) => (waktu += ms), periksa: makePeriksaSesi({ ambil, kini: () => waktu }) };
}

describe("periksaSesi", () => {
  it("permintaan beruntun hanya membaca database sekali", async () => {
    const { periksa, ambil } = bangun({ status: "Active", tokenVersion: 3 });
    expect(await Promise.all([periksa(SESI), periksa(SESI), periksa(SESI)])).toEqual(["berlaku", "berlaku", "berlaku"]);
    expect(await periksa(SESI)).toBe("berlaku");
    expect(ambil).toHaveBeenCalledOnce();
  });

  it("akun yang ditangguhkan berhenti paling lama 5 detik kemudian", async () => {
    const { periksa, db, maju } = bangun({ status: "Active", tokenVersion: 3 });
    expect(await periksa(SESI)).toBe("berlaku");
    db.isi = { status: "Suspended", tokenVersion: 4 };
    maju(UMUR_KEADAAN_MS);
    expect(await periksa(SESI)).toBe("berakhir");
  });

  it("sesudah peran berubah, token baru langsung diterima dan token lama diminta disegarkan", async () => {
    const { periksa, db } = bangun({ status: "Active", tokenVersion: 3 });
    await periksa(SESI);
    db.isi = { status: "Active", tokenVersion: 4 };
    expect(await periksa({ sub: "u1", tokenVersion: 4 })).toBe("berlaku");
    expect(await periksa(SESI)).toBe("berubah");
  });

  it("menolak akun yang tidak ada atau nonaktif", async () => {
    expect(await bangun(null).periksa(SESI)).toBe("berakhir");
    expect(await bangun({ status: "Locked", tokenVersion: 3 }).periksa(SESI)).toBe("berakhir");
  });

  it("gangguan database diteruskan sebagai galat, dan tidak diingat", async () => {
    const { periksa, ambil } = bangun({ status: "Active", tokenVersion: 3 });
    ambil.mockRejectedValueOnce(new Error("putus"));
    await expect(periksa(SESI)).rejects.toThrow("putus");
    expect(await periksa(SESI)).toBe("berlaku");
  });
});
