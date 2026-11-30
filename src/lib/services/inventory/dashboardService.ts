// dashboardService — agregat read-only Inventory: Beranda (`overview`) + Monitoring (`monitoring`).
// Saldo (proyeksi) di-join snapshot katalog master → nilai stok, reorder, kedaluwarsa (FEFO), movers
// (30 hari terakhir), pergerakan terkini. ACTOR-LESS (read murni) → boleh dipanggil langsung di Server Component.

import * as defaultDal from "@/lib/dal/inventory/stockDal";
import { rsDayKey } from "@/lib/time/rsTime";
import type {
  InvBerandaDTO, InvMonitoringDTO, StokStatus, InvStockAlertRow, InvExpiringRow,
} from "@/lib/schemas/inventory/dashboard";

type Dal = typeof defaultDal;
const DAY = 86_400_000;
const ALERT = new Set<StokStatus>(["Habis", "Kritis", "Rendah"]);
/** Periode "barang paling bergerak" di Monitoring (hari ke belakang). */
const MOVERS_HARI = 30;

function stokStatus(qty: number, reorderPoint: number, max: number): StokStatus {
  if (qty <= 0) return "Habis";
  if (qty <= reorderPoint * 0.5) return "Kritis";
  if (qty <= reorderPoint) return "Rendah";
  if (qty >= max * 0.95) return "Berlebih";
  return "Aman";
}
function sev(s: StokStatus): number {
  return s === "Habis" ? 0 : s === "Kritis" ? 1 : 2;
}
function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
/** Selisih hari kalender dua tanggal "YYYY-MM-DD" (a − b). */
function selisihHari(a: string, b: string): number {
  const utc = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
  return Math.round((utc(a) - utc(b)) / DAY);
}

interface ItemSnap { kode: string; nama: string; kategori: string; satuan: string; harga: number }

type BalanceRow = Awaited<ReturnType<Dal["listAllBalances"]>>[number];
type BatchRow = Awaited<ReturnType<Dal["listExpiringBatches"]>>[number];

function toAlertRow(b: BalanceRow, it: ItemSnap, locationNama: string, status: StokStatus): InvStockAlertRow {
  return {
    itemJenis: b.itemJenis, itemId: b.itemId, kode: it.kode, nama: it.nama, satuan: it.satuan,
    locationId: b.locationId, locationNama, qty: b.qtyOnHand, reorderPoint: b.reorderPoint, max: b.max, status,
  };
}
function toExpiringRow(b: BatchRow, it: ItemSnap | undefined, locationNama: string): InvExpiringRow {
  return {
    id: b.id, itemId: b.itemId, kode: it?.kode ?? "", nama: it?.nama ?? "—", satuan: it?.satuan ?? "—", batchNo: b.batchNo,
    locationId: b.locationId, locationNama, qty: b.qtyOnHand, nilai: b.qtyOnHand * (it?.harga ?? 0),
    expiryDate: b.expiryDate ? isoDate(b.expiryDate) : "",
  };
}

export function makeDashboardService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function loadItems(obatIds: string[], bmhpIds: string[]): Promise<Map<string, ItemSnap>> {
    const [obat, bmhp] = await Promise.all([dal.findObatByIds(obatIds), dal.findBmhpByIds(bmhpIds)]);
    const m = new Map<string, ItemSnap>();
    for (const o of obat) m.set(`Obat:${o.id}`, { kode: o.kode, nama: o.namaGenerik, kategori: o.kategori, satuan: o.satuanTerkecil ?? "—", harga: o.hargaSatuan });
    for (const b of bmhp) m.set(`BMHP:${b.id}`, { kode: b.kode, nama: b.nama, kategori: b.kategori, satuan: b.satuan, harga: b.hargaSatuan });
    return m;
  }

  async function overview(): Promise<InvBerandaDTO> {
    const cutoff = new Date(Date.now() + 90 * DAY);
    const [balances, batches, recent] = await Promise.all([
      dal.listAllBalances(),
      dal.listExpiringBatches(cutoff),
      dal.listRecentMovements(8),
    ]);

    const obatIds = new Set<string>(), bmhpIds = new Set<string>(), locIds = new Set<string>();
    const collect = (j: string, id: string) => (j === "Obat" ? obatIds : bmhpIds).add(id);
    for (const b of balances) { collect(b.itemJenis, b.itemId); locIds.add(b.locationId); }
    for (const b of batches) { collect(b.itemJenis, b.itemId); locIds.add(b.locationId); }
    for (const m of recent) {
      collect(m.itemJenis, m.itemId);
      if (m.fromLocationId) locIds.add(m.fromLocationId);
      if (m.toLocationId) locIds.add(m.toLocationId);
    }
    const [items, locs] = await Promise.all([loadItems([...obatIds], [...bmhpIds]), dal.findLocationNames([...locIds])]);
    const lName = new Map(locs.map((l) => [l.id, l.nama]));

    let nilai = 0;
    const lowStock: InvStockAlertRow[] = [];
    const reorderStatus = { habis: 0, kritis: 0, rendah: 0 };
    for (const b of balances) {
      const it = items.get(`${b.itemJenis}:${b.itemId}`);
      if (!it) continue;
      nilai += b.qtyOnHand * it.harga;
      const status = stokStatus(b.qtyOnHand, b.reorderPoint, b.max);
      if (ALERT.has(status)) {
        lowStock.push(toAlertRow(b, it, lName.get(b.locationId) ?? b.locationId, status));
        if (status === "Habis") reorderStatus.habis++;
        else if (status === "Kritis") reorderStatus.kritis++;
        else reorderStatus.rendah++;
      }
    }
    lowStock.sort((a, z) => sev(a.status) - sev(z.status));

    const expiring = batches.map((b) => toExpiringRow(b, items.get(`${b.itemJenis}:${b.itemId}`), lName.get(b.locationId) ?? b.locationId));
    // Rentang sisa hari kalender di zona RS (bukan selisih jam) — batch ED "hari ini" = 0 hari.
    const hariIni = rsDayKey(new Date());
    const expiringRentang = { lewat: 0, d30: 0, d90: 0 };
    for (const e of expiring) {
      if (!e.expiryDate) continue;
      const sisa = selisihHari(e.expiryDate, hariIni);
      if (sisa < 0) expiringRentang.lewat++;
      else if (sisa <= 30) expiringRentang.d30++;
      else expiringRentang.d90++;
    }
    const recentRows = recent.map((m) => {
      const it = items.get(`${m.itemJenis}:${m.itemId}`);
      return {
        id: m.id,
        jenis: m.jenis,
        itemId: m.itemId,
        nama: it?.nama ?? "—",
        satuan: it?.satuan ?? "—",
        refType: m.refType,
        refNo: m.refNo,
        qty: m.qty,
        dari: m.fromLocationId ? (lName.get(m.fromLocationId) ?? null) : null,
        ke: m.toLocationId ? (lName.get(m.toLocationId) ?? null) : null,
        petugas: m.petugas,
        waktu: m.createdAt.toISOString(),
      };
    });

    const skuSet = new Set(balances.map((b) => `${b.itemJenis}:${b.itemId}`));
    // Potongan daftar cukup lebar agar saringan status/rentang di Beranda bermakna; totalnya di `kpi`.
    return {
      kpi: { sku: skuSet.size, nilai, reorder: lowStock.length, expiring: expiring.length, reorderStatus, expiringRentang },
      lowStock: lowStock.slice(0, 20),
      expiring: expiring.slice(0, 20),
      recent: recentRows,
    };
  }

  async function monitoring(): Promise<InvMonitoringDTO> {
    const now = Date.now();
    const cutoff = new Date(now + 120 * DAY);
    const [balances, batches, moversRaw] = await Promise.all([
      dal.listAllBalances(),
      dal.listExpiringBatches(cutoff),
      dal.topMovers(10, new Date(now - MOVERS_HARI * DAY)),
    ]);

    const obatIds = new Set<string>(), bmhpIds = new Set<string>(), locIds = new Set<string>();
    const collect = (j: string, id: string) => (j === "Obat" ? obatIds : bmhpIds).add(id);
    for (const b of balances) { collect(b.itemJenis, b.itemId); locIds.add(b.locationId); }
    for (const b of batches) { collect(b.itemJenis, b.itemId); locIds.add(b.locationId); }
    for (const m of moversRaw) collect(m.itemJenis, m.itemId);
    const [items, locs] = await Promise.all([loadItems([...obatIds], [...bmhpIds]), dal.findLocationNames([...locIds])]);
    const lName = new Map(locs.map((l) => [l.id, l.nama]));

    let nilaiTotal = 0, habis = 0;
    const reorder: InvStockAlertRow[] = [];
    const locVal = new Map<string, number>();
    const stokItem = new Map<string, number>();
    for (const b of balances) {
      const key = `${b.itemJenis}:${b.itemId}`;
      stokItem.set(key, (stokItem.get(key) ?? 0) + b.qtyOnHand);
      const it = items.get(key);
      if (!it) continue;
      const val = b.qtyOnHand * it.harga;
      nilaiTotal += val;
      locVal.set(b.locationId, (locVal.get(b.locationId) ?? 0) + val);
      if (b.qtyOnHand <= 0) habis++;
      const status = stokStatus(b.qtyOnHand, b.reorderPoint, b.max);
      if (ALERT.has(status)) reorder.push(toAlertRow(b, it, lName.get(b.locationId) ?? b.locationId, status));
    }
    // Paling parah dulu; dalam status yang sama, cakupan stok (qty / ROP) terkecil dulu.
    const cakupan = (r: InvStockAlertRow) => r.qty / Math.max(1, r.reorderPoint);
    reorder.sort((a, z) => sev(a.status) - sev(z.status) || cakupan(a) - cakupan(z));

    const expiry = batches.map((b) => toExpiringRow(b, items.get(`${b.itemJenis}:${b.itemId}`), lName.get(b.locationId) ?? b.locationId));
    const valueByLocation = [...locVal.entries()]
      .map(([locationId, nilai]) => ({ locationId, locationNama: lName.get(locationId) ?? locationId, nilai }))
      .sort((a, z) => z.nilai - a.nilai);
    const movers = moversRaw.map((m) => {
      const key = `${m.itemJenis}:${m.itemId}`;
      const it = items.get(key);
      return {
        itemJenis: m.itemJenis, itemId: m.itemId, kode: it?.kode ?? "", nama: it?.nama ?? "—", kategori: it?.kategori ?? "—",
        satuan: it?.satuan ?? "—", qty: m._sum.qty ?? 0, transaksi: m._count._all, stok: stokItem.get(key) ?? 0,
      };
    });

    return {
      kpi: { nilaiTotal, reorder: reorder.length, expiring: expiry.length, habis },
      reorder, expiry, valueByLocation, movers, moversHari: MOVERS_HARI,
    };
  }

  return { overview, monitoring };
}

export const dashboardService = makeDashboardService();
