import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  ditagih: vi.fn(), kunciFinal: vi.fn(), tambahKoreksi: vi.fn(), listBerlaku: vi.fn(), create: vi.fn(), diterima: vi.fn(), rincian: vi.fn(), audit: vi.fn(),
}));
vi.mock("@/lib/dal/billing/billingReadDal", () => ({ petaObatDitagih: palsu.ditagih }));
vi.mock("@/lib/dal/billing/invoiceDal", () => ({ kunciFinal: palsu.kunciFinal, tambahKoreksi: palsu.tambahKoreksi }));
vi.mock("@/lib/dal/billing/notaKoreksiDal", () => ({ listBerlaku: palsu.listBerlaku, create: palsu.create }));
vi.mock("@/lib/dal/billing/paymentDal", () => ({ jumlahDiterima: palsu.diterima }));
vi.mock("./catatAudit", () => ({ catatAudit: palsu.audit }));
vi.mock("./nomorDokumen", () => ({ nomorDokumen: async () => "NK/2026/12/00001" }));
vi.mock("./rincianTagihan", () => ({ rincianFinal: palsu.rincian, nilaiBersih: ({ qty, hargaSatuan }: { qty: number; hargaSatuan: number }) => qty * hargaSatuan }));

import type { Actor } from "@/lib/auth/actor";
import type { Tx } from "@/lib/db/prisma";
import { koreksiPengembalian } from "./koreksiTagihanService";

const TX = {} as Tx;
const FINAL = { id: "inv-1", finalizedAt: new Date("2026-12-26T01:00:00Z"), totalFinal: 150_000, totalKoreksi: 0, diskonInvoice: 0, materai: 0, ppnPct: 0 };
const baris = (id: string, qty: number, hargaSatuan: number) => ({ sourceRef: `resep:r-1:${id}`, nama: id, kategori: "Obat", satuan: "vial", qty, hargaSatuan });
const koreksi = (jumlah = 4, obat = [{ resepOrderId: "r-1", resepItemId: "i-1", jumlah }]) =>
  koreksiPengembalian({ kunjunganId: "k-1", pengembalianId: "d-1", obat }, "Apt. Lia", { userId: "u-1" } as Actor, TX);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.kunciFinal.mockResolvedValue(FINAL);
  palsu.rincian.mockResolvedValue({ items: [baris("i-1", 10, 10_000), baris("i-2", 1, 50_000)], subtotal: 150_000 });
  palsu.listBerlaku.mockResolvedValue([]);
  palsu.ditagih.mockResolvedValue(new Map([["i-1", 6]]));
  palsu.diterima.mockResolvedValue(150_000);
});

describe("nota koreksi pengembalian obat", () => {
  it("mengurangi tagihan final dan menyebut kelebihan bayar pasien", async () => {
    await expect(koreksi()).resolves.toEqual({ nomor: "NK/2026/12/00001", total: 40_000, lebihBayar: 40_000 });
    expect(palsu.create.mock.calls[0][0]).toMatchObject({
      invoiceId: "inv-1", finalisasiAt: FINAL.finalizedAt, sumber: "Pengembalian", sumberId: "d-1", total: 40_000, dibuatOleh: "Apt. Lia",
      items: [{ sourceRef: "resep:r-1:i-1", qty: 4, nilai: 40_000 }],
    });
    expect(palsu.tambahKoreksi).toHaveBeenCalledWith("inv-1", 40_000, TX);
    expect(palsu.audit).toHaveBeenCalledOnce();
  });

  it("pasien yang belum lunas hanya berkurang sisanya", async () => {
    palsu.diterima.mockResolvedValue(50_000);
    await expect(koreksi()).resolves.toMatchObject({ lebihBayar: 0 });
  });

  it("jumlah yang sudah masuk nota sebelumnya tidak dikurangi lagi", async () => {
    palsu.kunciFinal.mockResolvedValue({ ...FINAL, totalKoreksi: 30_000 });
    palsu.listBerlaku.mockResolvedValue([{ items: [{ sourceRef: "resep:r-1:i-1", qty: 3 }] }]);
    await expect(koreksi()).resolves.toMatchObject({ total: 10_000, lebihBayar: 40_000 });
  });

  it("tidak menerbitkan nota bila tidak ada yang perlu dikurangi", async () => {
    await expect(koreksi(0, [])).resolves.toBeNull();
    palsu.ditagih.mockResolvedValue(new Map([["i-1", 10]]));
    await expect(koreksi()).resolves.toBeNull();
    expect(palsu.create).not.toHaveBeenCalled();
    expect(palsu.tambahKoreksi).not.toHaveBeenCalled();
  });

  it("ditolak bila kasir baru saja membuka tagihannya", async () => {
    palsu.kunciFinal.mockResolvedValue(null);
    await expect(koreksi()).rejects.toThrow("dibuka lagi oleh Kasir");
  });
});
