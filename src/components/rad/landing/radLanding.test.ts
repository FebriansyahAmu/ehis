import { describe, expect, it } from "vitest";
import type { RadHasilRingkasDTO, RadOrderWorklistDTO } from "@/lib/schemas/rad/radOrder";
import {
  bebanPerModalitas, hitungRingkasan, hitungUsia, menitLayanan, SARING_AWAL, saringkan, statusTat, toRadItem, urutkan,
} from "./radLanding";

const NOW = Date.parse("2026-12-22T10:00:00+07:00");
const menitLalu = (m: number) => new Date(NOW - m * 60_000).toISOString();

function dto(p: Partial<RadOrderWorklistDTO> & { id: string }, hasil: Partial<RadHasilRingkasDTO> | null = null, modalitas: string[] = ["XR"]): RadOrderWorklistDTO {
  return {
    kunjunganId: "k-1",
    radKode: null,
    radNama: "Radiologi",
    catatan: null,
    prioritas: "Rutin",
    status: "Diterima",
    penulis: "dr. Ani",
    dpjp: null,
    penulisKontak: null,
    verifikasi: null,
    items: modalitas.map((m, i) => ({
      id: `${p.id}-${i}`, radCatalogId: null, kode: "RAD-0001", nama: `Periksa ${m}`, modalitas: m, region: "Thorax",
      waktuTunggu: null, persiapan: null, harga: null, acsn: `R261222000${i}`,
    })),
    createdAt: menitLalu(30),
    noOrder: "KJ-001",
    noRM: "26120001",
    namaPasien: "Pasien Uji",
    tanggalLahir: "1990-12-23T00:00:00.000Z",
    gender: "L",
    unit: "Rawat Jalan",
    akuisisi: null,
    hasil: hasil ? { at: menitLalu(10), radiolog: "dr. Rad", validatedAt: null, kritis: 0, kritisBelumKonfirmasi: 0, ...hasil } : null,
    ...p,
  };
}
const item = (...a: Parameters<typeof dto>) => toRadItem(dto(...a), NOW);

describe("radLanding", () => {
  it("memetakan status server ke tahap; draf atau akuisisi memajukan order Diterima ke ekspertise", () => {
    expect(item({ id: "a", status: "Menunggu" }).tahap).toBe("belum");
    expect(item({ id: "b" }).tahap).toBe("periksa");
    expect(item({ id: "c", akuisisi: { at: menitLalu(5), radiografer: ["R"] } }).tahap).toBe("ekspertise");
    expect(item({ id: "d" }, {})).toMatchObject({ tahap: "ekspertise", draf: true });
    expect(item({ id: "e", status: "Diperiksa" })).toMatchObject({ tahap: "ekspertise", draf: false });
    expect(item({ id: "f", status: "Selesai" }, { validatedAt: menitLalu(1) })).toMatchObject({ tahap: "selesai", draf: false });
  });

  it("umur belum bertambah sebelum hari ulang tahun", () => {
    expect(hitungUsia("1990-12-23T00:00:00.000Z", NOW)).toBe(35);
    expect(hitungUsia("1990-12-22T00:00:00.000Z", NOW)).toBe(36);
    expect(hitungUsia(null, NOW)).toBeNull();
  });

  it("target mengikuti prioritas dan waktu berhenti saat laporan dirilis", () => {
    const cito = item({ id: "a", prioritas: "CITO", createdAt: menitLalu(61) });
    expect(cito.targetMenit).toBe(60);
    expect(statusTat(cito, NOW)).toBe("lewat");
    expect(statusTat(item({ id: "b", prioritas: "Segera", createdAt: menitLalu(150) }), NOW)).toBe("dekat");
    const selesai = item({ id: "c", status: "Selesai", createdAt: menitLalu(90) }, { validatedAt: menitLalu(30) });
    expect(menitLayanan(selesai, NOW)).toBe(60);
  });

  it("ringkasan menghitung tahap, draf, kritis, dan ketepatan rilis hari ini", () => {
    const r = hitungRingkasan([
      item({ id: "a", status: "Menunggu", prioritas: "CITO", createdAt: menitLalu(80) }),
      item({ id: "b" }),
      item({ id: "c", status: "Diperiksa" }, { kritis: 1, kritisBelumKonfirmasi: 1 }),
      item({ id: "d", status: "Selesai", createdAt: menitLalu(100) }, { validatedAt: menitLalu(40) }),
      item({ id: "e", status: "Selesai", createdAt: menitLalu(600) }, { validatedAt: menitLalu(20) }),
    ], NOW);
    expect(r).toMatchObject({
      belum: 1, belumCito: 1, periksa: 1, ekspertise: 1, ekspertiseDraf: 1, kritisBelum: 1,
      lewat: 1, selesaiHariIni: 2, tepatPct: 50, medianMenit: 320,
    });
  });

  it("order multi-modalitas terhitung di tiap alat; modalitas tak dikenal jadi Lainnya", () => {
    const items = [
      item({ id: "a", status: "Menunggu", prioritas: "CITO" }, null, ["US", "XR", "XR"]),
      item({ id: "b" }, null, ["XR"]),
      item({ id: "c" }, null, [""]),
      item({ id: "d", status: "Ditolak" }, null, ["CT"]),
    ];
    const b = bebanPerModalitas(items);
    expect(b.map((x) => [x.kode, x.total, x.cito])).toEqual([["XR", 2, 1], ["US", 1, 1], ["LN", 1, 0]]);
    expect(saringkan(items, { ...SARING_AWAL, modalitas: "XR" }, NOW).map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("saringan menggabungkan tahap, unit, penanda, dan pencarian ACSN", () => {
    const items = [
      item({ id: "a", unit: "IGD", prioritas: "CITO", createdAt: menitLalu(70) }),
      item({ id: "b", unit: "IGD" }),
      item({ id: "c", status: "Selesai", unit: "IGD" }, { validatedAt: menitLalu(1) }),
    ];
    const id = (s: Partial<typeof SARING_AWAL>, abaikan?: "tahap") => saringkan(items, { ...SARING_AWAL, ...s }, NOW, abaikan).map((x) => x.id);
    expect(id({})).toEqual(["a", "b"]);
    expect(id({ penanda: ["lewat"] })).toEqual(["a"]);
    expect(id({ tahap: "selesai", q: "r2612220000" })).toEqual(["c"]);
    expect(id({ tahap: "selesai" }, "tahap")).toEqual(["a", "b", "c"]);
    expect(id({ unit: "Rawat Inap" })).toEqual([]);
  });

  it("urutan prioritas: kritis belum dilaporkan, CITO, lalu terlama; selesai di akhir", () => {
    const items = [
      item({ id: "selesai", status: "Selesai" }, { validatedAt: menitLalu(1) }),
      item({ id: "rutin-lama", createdAt: menitLalu(90) }),
      item({ id: "cito", prioritas: "CITO", createdAt: menitLalu(5) }),
      item({ id: "kritis", status: "Diperiksa" }, { kritis: 1, kritisBelumKonfirmasi: 1 }),
      item({ id: "rutin-baru", createdAt: menitLalu(10) }),
    ];
    expect(urutkan(items, "prioritas").map((i) => i.id)).toEqual(["kritis", "cito", "rutin-lama", "rutin-baru", "selesai"]);
  });
});
