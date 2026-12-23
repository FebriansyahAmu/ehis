import { describe, expect, it } from "vitest";
import { jadwalUji, slotUji } from "@/lib/master/jadwalDokter/contohUji";
import { kapasitasPoli } from "./kapasitas";

const [SENIN, SELASA, RABU] = [1, 2, 3];
const pagi = (hari: number) => slotUji(hari, "08:00", "12:00");
const siang = (hari: number) => slotUji(hari, "13:00", "17:00");
const JADWAL = [
  jadwalUji("a", "INT", [pagi(SENIN), pagi(RABU)]),
  jadwalUji("b", "INT", [siang(SENIN)]),
  jadwalUji("c", "ANA", [pagi(SELASA)]),
  jadwalUji("d", "INT", [pagi(SENIN)], { status: "Cuti" }),
  jadwalUji("e", "INT", [pagi(SENIN)], { dokter: { id: "e", nama: "e", aktif: false } }),
];

describe("kapasitasPoli", () => {
  it("menjumlah dokter yang praktik pada hari itu saja; cuti dan dokter nonaktif tidak dihitung", () => {
    const [int, ana] = kapasitasPoli(JADWAL, SENIN);
    expect(int).toMatchObject({
      kode: "INT", dokter: 2, sesi: 2, kuotaJkn: 40, kuotaNonJkn: 20, jamMulai: "08:00", jamSelesai: "17:00",
    });
    expect(ana).toMatchObject({ kode: "ANA", sesi: 0, jamMulai: null });
  });

  it("sepekan: dokter dihitung sekali, sesi per hari", () => {
    const int = kapasitasPoli(JADWAL, null).find((p) => p.kode === "INT");
    expect(int).toMatchObject({ dokter: 2, sesi: 3, kuotaJkn: 60 });
  });
});
