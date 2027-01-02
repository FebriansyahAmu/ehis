import { describe, expect, it } from "vitest";
import { tanggalSingkat, tulisPengesahan } from "./teksPengesahan";

const terakhir = { dokter: "dr. Budi", ruangan: "ICU 1", pada: "2027-01-02T01:10:00.000Z" };
const konteks = { terakhir: null, akhirAt: "2027-01-03T00:00:00.000Z", boleh: true };

describe("teks pengesahan lembar", () => {
  it("menyebut dokter dan jamnya", () => {
    expect(tulisPengesahan("Sah", { ...konteks, terakhir })).toContain("Disahkan dr. Budi");
    expect(tulisPengesahan("Berubah", { ...konteks, terakhir })).toContain("berubah sesudah disahkan dr. Budi");
  });

  it("lembar yang belum selesai hanya diberitahukan kepada yang boleh mengesahkan", () => {
    expect(tulisPengesahan("Berjalan", konteks)).toContain("bisa disahkan sesudah");
    expect(tulisPengesahan("Berjalan", { ...konteks, boleh: false })).toBeNull();
    expect(tulisPengesahan("Kosong", konteks)).toBeNull();
  });

  it("tanggal tidak bergeser menurut zona perangkat", () => {
    expect(tanggalSingkat("2027-01-01")).toBe("1 Jan");
  });
});
