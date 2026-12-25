import { describe, expect, it } from "vitest";
import type { LabOrderWorklistDTO, LabHasilRingkasDTO } from "@/lib/schemas/lab/labOrder";
import { hitungRingkasan, menitLayanan, statusTat, toLabItem, urutkan } from "./labLanding";

const NOW = Date.parse("2026-12-22T10:00:00+07:00");
const menitLalu = (m: number) => new Date(NOW - m * 60_000).toISOString();

function dto(p: Partial<LabOrderWorklistDTO> & { id: string }, hasil: Partial<LabHasilRingkasDTO> | null = null): LabOrderWorklistDTO {
  return {
    kunjunganId: "k-1",
    labKode: null,
    labNama: "Lab Sentral",
    catatan: null,
    prioritas: "Rutin",
    status: "Diterima",
    penulis: "dr. Ani",
    dpjp: null,
    penulisKontak: null,
    items: [{ id: `${p.id}-i`, labTestId: null, kodeTes: "DL", namaTes: "Darah lengkap", kategori: "Hematologi", waktuTunggu: null, harga: null }],
    createdAt: menitLalu(30),
    diterimaAt: null,
    diterimaOleh: null,
    noOrder: "KJ-001",
    noRM: "26120001",
    namaPasien: "Pasien Uji",
    tanggalLahir: "1990-01-01T00:00:00.000Z",
    gender: "L",
    unit: "Rawat Jalan",
    hasil: hasil
      ? { at: menitLalu(10), analis: "Analis", validatedAt: null, validator: null, kritis: 0, kritisBelumKonfirmasi: 0, ...hasil }
      : null,
    ...p,
  };
}

describe("labLanding", () => {
  it("memetakan status server ke tahap landing", () => {
    expect(toLabItem(dto({ id: "a", status: "Menunggu" })).tahap).toBe("belum");
    expect(toLabItem(dto({ id: "b", status: "Diterima" })).tahap).toBe("hasil");
    expect(toLabItem(dto({ id: "c", status: "Divalidasi" }, {})).tahap).toBe("validasi");
    expect(toLabItem(dto({ id: "d", status: "Selesai" }, { validatedAt: menitLalu(5) })).tahap).toBe("selesai");
  });

  it("target CITO = 60 menit, selain itu mengikuti unit asal", () => {
    expect(toLabItem(dto({ id: "a", prioritas: "CITO", unit: "Rawat Jalan" })).targetMenit).toBe(60);
    expect(toLabItem(dto({ id: "b", unit: "IGD" })).targetMenit).toBe(60);
    expect(toLabItem(dto({ id: "c", unit: "Rawat Inap" })).targetMenit).toBe(120);
  });

  it("waktu layanan berhenti saat hasil dirilis", () => {
    const it = toLabItem(dto({ id: "a", status: "Selesai", createdAt: menitLalu(90) }, { validatedAt: menitLalu(30) }));
    expect(menitLayanan(it, NOW)).toBe(60);
    expect(statusTat(it, NOW)).toBe("aman"); // RJ target 120
  });

  it("order berjalan dibandingkan jam sekarang", () => {
    const dekat = toLabItem(dto({ id: "a", unit: "IGD", createdAt: menitLalu(50) }));
    const lewat = toLabItem(dto({ id: "b", unit: "IGD", createdAt: menitLalu(75) }));
    expect(statusTat(dekat, NOW)).toBe("dekat");
    expect(statusTat(lewat, NOW)).toBe("lewat");
  });

  it("ringkasan menghitung tiap tahap, kritis, dan ketepatan rilis hari ini", () => {
    const items = [
      dto({ id: "a", status: "Menunggu", prioritas: "CITO" }),
      dto({ id: "b", status: "Diterima", unit: "IGD", createdAt: menitLalu(80) }),
      dto({ id: "c", status: "Divalidasi" }, { kritis: 2, kritisBelumKonfirmasi: 1 }),
      dto({ id: "d", status: "Selesai", createdAt: menitLalu(100) }, { validatedAt: menitLalu(40) }),
      dto({ id: "e", status: "Selesai", createdAt: menitLalu(300) }, { validatedAt: menitLalu(20) }),
    ].map(toLabItem);
    const r = hitungRingkasan(items, NOW);
    expect(r).toMatchObject({ belum: 1, belumCito: 1, hasil: 1, validasi: 1, validasiKritis: 1, kritisBelum: 1, lewat: 1, selesaiHariIni: 2, tepatPct: 50 });
    expect(r.medianMenit).toBe(170); // (60 + 280) / 2
  });

  it("urutan prioritas: berjalan, CITO dulu, lalu terlama", () => {
    const items = [
      dto({ id: "selesai", status: "Selesai" }, { validatedAt: menitLalu(1) }),
      dto({ id: "rutin-lama", createdAt: menitLalu(90) }),
      dto({ id: "cito", prioritas: "CITO", createdAt: menitLalu(5) }),
      dto({ id: "rutin-baru", createdAt: menitLalu(10) }),
    ].map(toLabItem);
    expect(urutkan(items, "prioritas").map((i) => i.id)).toEqual(["cito", "rutin-lama", "rutin-baru", "selesai"]);
  });
});
