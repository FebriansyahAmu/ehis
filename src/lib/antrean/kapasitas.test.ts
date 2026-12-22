import { describe, expect, it } from "vitest";
import { akanTertimpa, kapasitasPoli } from "./kapasitas";
import type { Hari, JadwalDokter } from "@/lib/master/jadwalDokterStore";

function dokter(kode: string, poli: string, hari: Hari[], lain: Partial<JadwalDokter> = {}): JadwalDokter {
  return {
    dokterKode: kode, dokterNama: kode, poliKode: poli, poliNama: poli, spesialis: "", status: "Aktif", sumber: "HFIS",
    slots: hari.map((h) => ({ id: `${kode}-${h}`, hari: h, jamMulai: kode === "b" ? "13:00" : "08:00", jamSelesai: kode === "b" ? "17:00" : "12:00", kuotaJKN: 20, kuotaNonJKN: 5, menitPerPasien: 10 })),
    ...lain,
  };
}

const JADWAL = [dokter("a", "INT", ["Senin", "Rabu"]), dokter("b", "INT", ["Senin"]), dokter("c", "ANA", ["Selasa"]), dokter("d", "INT", ["Senin"], { status: "Cuti" })];

describe("kapasitasPoli", () => {
  it("menjumlah dokter aktif pada hari itu saja", () => {
    const [int, ana] = kapasitasPoli(JADWAL, "Senin");
    expect(int).toMatchObject({ poliKode: "INT", dokter: 2, sesi: 2, kuotaJKN: 40, kuotaNonJKN: 10, jamMulai: "08:00", jamSelesai: "17:00" });
    expect(ana).toMatchObject({ poliKode: "ANA", sesi: 0, jamMulai: null });
  });

  it("sepekan: dokter dihitung sekali, sesi per hari", () => {
    expect(kapasitasPoli(JADWAL, null).find((p) => p.poliKode === "INT")).toMatchObject({ dokter: 2, sesi: 3, kuotaJKN: 60 });
  });
});

describe("akanTertimpa", () => {
  it("jadwal manual dan dokter cuti", () => {
    const j = [...JADWAL, dokter("e", "ANA", ["Senin"], { sumber: "Manual" })];
    expect(akanTertimpa(j).map((d) => d.dokterKode)).toEqual(["d", "e"]);
  });
});
