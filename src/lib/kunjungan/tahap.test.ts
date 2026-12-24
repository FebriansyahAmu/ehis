import { describe, expect, it } from "vitest";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { tahapKunjungan } from "./tahap";

const HARI_INI = "2026-12-24";
const siang = (hari: string) => `${hari}T04:00:00.000Z`;
const booking = (hari: string, statusAntrean: StatusAntrean | null = "Booked") =>
  tahapKunjungan({ status: "Registered", statusAntrean, waktuKunjungan: siang(hari) }, HARI_INI);

describe("tahap kunjungan di dasbor pasien", () => {
  it("booking hari lain tidak dihitung sebagai kunjungan aktif", () => {
    expect(booking("2026-12-28")).toEqual({ status: "Booking", fase: "Terjadwal" });
    expect(booking("2026-12-20")).toEqual({ status: "Booking", fase: "TidakDatang" });
  });

  it("booking hari ini tetap aktif sampai pasien check-in", () => {
    expect(booking(HARI_INI)).toEqual({ status: "Aktif", fase: "BelumCheckin" });
    expect(booking(HARI_INI, "MenungguPoli")).toEqual({ status: "Aktif", fase: "BelumDiterima" });
  });

  it("kunjungan tanpa antrean dan yang sudah berjalan mengikuti statusnya", () => {
    expect(booking("2026-12-20", null).fase).toBe("BelumDiterima");
    const berjalan = { statusAntrean: "Booked" as const, waktuKunjungan: siang(HARI_INI) };
    expect(tahapKunjungan({ ...berjalan, status: "InService" }, HARI_INI).fase).toBe("DalamPelayanan");
    expect(tahapKunjungan({ ...berjalan, status: "Cancelled" }, HARI_INI).status).toBe("Dibatalkan");
  });
});
