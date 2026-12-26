import { describe, expect, it } from "vitest";
import { CatatanKlinisInput } from "@/lib/schemas/farmasi/klinis";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { BUKAN_ALERGI, EFEK_KOSONG, pisahkan, susunEfek, type IsianEfek } from "./isianEfek";

const periksa = (isian: IsianEfek) => CatatanKlinisInput.safeParse(susunEfek(isian));
const LENGKAP: IsianEfek = {
  ...EFEK_KOSONG, obatLain: "Jamu pegal linu", waktu: "2026-12-26T09:00", gejala: "ruam, gatal", tindakan: "Dihentikan", kesudahan: "Belum sembuh", alergi: BUKAN_ALERGI,
};

describe("isian efek samping", () => {
  it("memisahkan gejala dan membuang yang kembar", () => expect(pisahkan("ruam, gatal;\nruam ,")).toEqual(["ruam", "gatal"]));

  it("menyebut semua isian wajib yang masih kosong", () => {
    expect(galatIsian(periksa(EFEK_KOSONG))).toEqual({
      obat: "Pilih obat yang dicurigai",
      waktu: "Isi waktunya",
      gejala: "Isi gejala yang muncul",
      tindakan: "Pilih tindakan terhadap obat",
      kesudahan: "Pilih kesudahannya",
      alergi: "Pilih apakah ini reaksi alergi",
    });
  });

  it("menerima obat di luar resep dan bukan alergi", () => {
    const hasil = periksa(LENGKAP);
    expect(hasil.success && hasil.data).toMatchObject({ obat: [{ nama: "Jamu pegal linu" }], gejala: ["ruam", "gatal"], alergi: null, serius: [] });
  });

  it("meneruskan derajat alergi", () => {
    const hasil = periksa({ ...LENGKAP, alergi: "Berat" });
    expect(hasil.success && hasil.data).toMatchObject({ alergi: "Berat" });
  });
});
