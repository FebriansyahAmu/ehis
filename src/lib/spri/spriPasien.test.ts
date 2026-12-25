import { describe, expect, it } from "vitest";
import { BERLAKU, belumDipakai, spriPerKunjungan } from "./spriPasien";

describe("SPRI pasien", () => {
  it("SPRI yang dibatalkan atau tergantikan tidak berlaku", () => {
    expect(BERLAKU).toEqual(["MenungguRef", "Terbit", "Dikonsumsi"]);
  });

  it("hanya yang belum dipakai yang bisa didaftarkan ranap", () => {
    const status = ["MenungguRef", "Terbit", "Dikonsumsi", "Batal", "Tergantikan"] as const;
    expect(status.filter((s) => belumDipakai({ status: s }))).toEqual(["MenungguRef", "Terbit"]);
  });

  it("menandai kunjungan asal dan kunjungan ranapnya, SPRI terbaru menang", () => {
    const baru = { id: "s-2", kunjunganId: "igd-1", riKunjunganId: null };
    const lama = { id: "s-1", kunjunganId: "igd-1", riKunjunganId: "ri-1" };
    expect(spriPerKunjungan([baru, lama])).toEqual({ "igd-1": baru, "ri-1": lama });
  });
});
