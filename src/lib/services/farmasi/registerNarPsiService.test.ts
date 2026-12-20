// Unit test laporan Register N/P — hitung mundur saldo awal, lingkup lokasi, transfer internal,
// identitas resep. NO DB: DAL di-inject palsu. Zona RS = Asia/Jakarta (bawaan rsTime).

import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/dal/farmasi/registerNarPsiDal", () => ({}));

import { makeRegisterNarPsiService } from "@/lib/services/farmasi/registerNarPsiService";
import type * as DalNS from "@/lib/dal/farmasi/registerNarPsiDal";

const OBAT = "00000000-0000-0000-0000-0000000000a1";
const DEPO = "00000000-0000-0000-0000-0000000000d1";
const GUDANG = "00000000-0000-0000-0000-0000000000d2";
const RESEP = "00000000-0000-0000-0000-0000000000r1";

type Gerak = { id: string; jenis: string; qty: number; from: string | null; to: string | null; at: string; refType?: string; refId?: string };

function dalPalsu(gerak: Gerak[], saldo: { loc: string; qty: number; rop?: number }[]) {
  return {
    listObatNarPsi: async () => [
      { id: OBAT, kode: "OBT-1", namaGenerik: "Morfin", namaDagang: "MST", kekuatan: "10 mg", bentuk: "Tablet", satuanTerkecil: "tablet", golongan: "Narkotika_II" },
      { id: "x", kode: "OBT-2", namaGenerik: "Parasetamol", namaDagang: "", kekuatan: "500 mg", bentuk: "Tablet", satuanTerkecil: "tablet", golongan: "Bebas" },
    ],
    listBalances: async () => saldo.map((s) => ({ itemId: OBAT, locationId: s.loc, qtyOnHand: s.qty, reorderPoint: s.rop ?? 0 })),
    listMovementsSince: async (_ids: string[], sejak: Date) =>
      gerak
        .map((g) => ({
          id: g.id, itemId: OBAT, jenis: g.jenis, qty: g.qty, fromLocationId: g.from, toLocationId: g.to,
          refType: g.refType ?? null, refNo: null, refId: g.refId ?? null, alasan: null, petugas: "Apt. A",
          createdAt: new Date(g.at),
        }))
        .filter((m) => m.createdAt >= sejak),
    findLocationNames: async (ids: string[]) => ids.map((id) => ({ id, nama: id === DEPO ? "Depo IGD" : "Gudang" })),
    listResepIdentitas: async (ids: string[]) => ids.map((id) => ({
      id, penulis: "dr. B",
      kunjungan: { pasien: { noRm: "26010001", nama: "Pasien Uji" } },
      dispensings: [{ apoteker: "Apt. A", petugas2Nar: null, narDoubleCheck: null }],
    })),
  } as unknown as typeof DalNS;
}

const GERAK: Gerak[] = [
  { id: "1", jenis: "IN", qty: 100, from: null, to: GUDANG, at: "2026-11-03T03:00:00Z" },
  { id: "2", jenis: "TRANSFER", qty: 30, from: GUDANG, to: DEPO, at: "2026-11-05T03:00:00Z" },
  { id: "3", jenis: "OUT", qty: 4, from: DEPO, to: null, at: "2026-11-10T03:00:00Z", refType: "RESEP_DISPENSING", refId: RESEP },
  { id: "4", jenis: "OPNAME", qty: -1, from: DEPO, to: null, at: "2026-11-30T03:00:00Z" },
  { id: "5", jenis: "OUT", qty: 5, from: DEPO, to: null, at: "2026-12-02T03:00:00Z" }, // sesudah bulan laporan
];

const now = () => new Date("2026-12-15T03:00:00Z");

describe("registerNarPsiService.laporan", () => {
  it("semua lokasi: transfer internal netral, saldo awal dihitung mundur", async () => {
    // Saldo kini = 10 (sebelum Nov) + 100 − 4 − 1 − 5 = 100 → gudang 70, depo 30 − 4 − 1 − 5 = 20
    const svc = makeRegisterNarPsiService({ dal: dalPalsu(GERAK, [{ loc: GUDANG, qty: 80 }, { loc: DEPO, qty: 20 }]), now });
    const r = await svc.laporan({ bulan: "2026-11" });
    const o = r.obat[0];
    expect(r.obat).toHaveLength(1);
    expect(o.awal).toBe(10);
    expect(o.masuk).toBe(100);
    expect(o.keluar).toBe(4);
    expect(o.penyesuaian).toBe(-1);
    expect(o.akhir).toBe(105);
    expect(o.awal + o.masuk - o.keluar + o.penyesuaian).toBe(o.akhir);
    expect(o.mutasi.map((m) => m.delta)).toEqual([100, 0, -4, -1]);
    expect(o.keluarResep).toBe(4);
    expect(o.mutasi[2].resep?.namaPasien).toBe("Pasien Uji");
    expect(r.berjalan).toBe(false);
  });

  it("satu lokasi: transfer masuk dihitung, mutasi lokasi lain tak tampil", async () => {
    const svc = makeRegisterNarPsiService({ dal: dalPalsu(GERAK, [{ loc: GUDANG, qty: 80 }, { loc: DEPO, qty: 20 }]), now });
    const o = (await svc.laporan({ bulan: "2026-11", lokasiId: DEPO })).obat[0];
    expect(o.awal).toBe(0);
    expect(o.masuk).toBe(30);
    expect(o.akhir).toBe(25);
    expect(o.mutasi.map((m) => m.id)).toEqual(["2", "3", "4"]);
  });

  it("menolak bulan yang belum berjalan", async () => {
    const svc = makeRegisterNarPsiService({ dal: dalPalsu([], []), now });
    await expect(svc.laporan({ bulan: "2027-01" })).rejects.toThrow();
  });
});
