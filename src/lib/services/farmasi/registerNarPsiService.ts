// registerNarPsiService — laporan bulanan Register Narkotika & Psikotropika (read-only, actor-less).
// Per obat N/P: stok awal · masuk · keluar · penyesuaian · stok akhir (format SIPNAP) + kartu stok
// (mutasi bulan itu dengan saldo berjalan). Saldo awal dihitung MUNDUR dari saldo kini dikurangi
// semua mutasi sejak awal bulan → selalu konsisten dengan ledger (awal + Σ delta bulan = akhir).
//
// Lingkup lokasi: semua lokasi (bawaan, rekap RS) atau satu lokasi. Di lingkup "semua", transfer
// antar lokasi bernilai 0 (tidak dihitung masuk/keluar); di satu lokasi, transfer masuk/keluar dihitung.
// Bulan dihitung menurut kalender RS (RS_TIMEZONE).

import * as defaultDal from "@/lib/dal/farmasi/registerNarPsiDal";
import { Errors } from "@/lib/errors/appError";
import { batchKemasan } from "@/lib/inventory/bagiBatch";
import { kategoriGolongan } from "@/lib/obat/golongan";
import { rsDayKey, rsStartOfDay } from "@/lib/time/rsTime";
import type {
  MutasiJenis, NarPsiKategori, RegisterNarPsiDTO, RegisterNarPsiQuery, RegisterNpBatchDTO, RegisterNpMutasiDTO,
  RegisterNpObatDTO, RegisterNpResepDTO,
} from "@/lib/schemas/farmasi/registerNarPsi";

type Dal = typeof defaultDal;
type ObatRow = Awaited<ReturnType<Dal["listObatNarPsi"]>>[number];

const REF_DISPENSING = "RESEP_DISPENSING";
const REF_PEMBALIKAN = `${REF_DISPENSING}_REVERSAL`;
const REF_RESEP = [REF_DISPENSING, REF_PEMBALIKAN, "PENGGANTIAN_OBAT", "PENARIKAN_TROLI", "MAR", "MAR_KOREKSI", "RESEP_RETUR"];
const KELUAR_RESEP = [REF_DISPENSING, "PENGGANTIAN_OBAT", "PENARIKAN_TROLI", "MAR"];
const KEMBALI_RESEP = [REF_PEMBALIKAN, "PENGGANTIAN_OBAT", "MAR_KOREKSI", "RESEP_RETUR"];

type ResepRow = Awaited<ReturnType<Dal["listResepIdentitas"]>>[number];
type GerakRow = Awaited<ReturnType<Dal["listMovementsSince"]>>[number];

const hariTanggal = (tanggal: Date | null): string | null => tanggal?.toISOString().slice(0, 10) ?? null;

function batchTercatat({ dispensings: [serah], items }: ResepRow, kodeObat: string): RegisterNpBatchDTO[] {
  const itemIds = new Set(items.filter((i) => i.kodeObat === kodeObat).map((i) => i.id));
  return (serah?.batch ?? []).filter((b) => itemIds.has(b.resepItemId))
    .map(({ batchNo, kedaluwarsa }) => ({ batchNo, kedaluwarsa: hariTanggal(kedaluwarsa) }));
}

function batchMutasi({ batch, refType }: GerakRow, resep: ResepRow | undefined, kodeObat: string): RegisterNpBatchDTO[] {
  const ledger = batch && { batchNo: batch.batchNo, kedaluwarsa: hariTanggal(batch.expiryDate) };
  if (ledger && batchKemasan(ledger)) return [ledger];
  const tercatat = resep && refType === REF_DISPENSING ? batchTercatat(resep, kodeObat) : [];
  return tercatat.length > 0 || !ledger ? tercatat : [ledger];
}

function kategoriOf(golongan: string | null): NarPsiKategori | null {
  const kategori = kategoriGolongan(golongan);
  return kategori === "Reguler" ? null : kategori;
}

function bulanBerikut(bulan: string): string {
  const [y, m] = bulan.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

interface Gerak {
  jenis: string;
  qty: number;
  fromLocationId: string | null;
  toLocationId: string | null;
}

/** Komponen perubahan saldo dalam lingkup: masuk (≥0) · keluar (≥0) · penyesuaian (bertanda). */
function urai(m: Gerak, dalam: (loc: string | null) => boolean) {
  const asal = dalam(m.fromLocationId);
  const tujuan = dalam(m.toLocationId);
  switch (m.jenis) {
    case "IN":
      return { masuk: tujuan ? m.qty : 0, keluar: 0, sesuai: 0 };
    case "OUT":
      return { masuk: 0, keluar: asal ? m.qty : 0, sesuai: 0 };
    case "TRANSFER":
      // Asal & tujuan sama-sama dalam lingkup → perpindahan internal, saldo lingkup tak berubah.
      return { masuk: tujuan && !asal ? m.qty : 0, keluar: asal && !tujuan ? m.qty : 0, sesuai: 0 };
    default: // ADJUST · OPNAME — qty sudah bertanda, lokasi di `fromLocationId`
      return { masuk: 0, keluar: 0, sesuai: asal ? m.qty : 0 };
  }
}

export function makeRegisterNarPsiService(deps: { dal?: Dal; now?: () => Date } = {}) {
  const dal = deps.dal ?? defaultDal;
  const now = deps.now ?? (() => new Date());

  async function laporan(query: RegisterNarPsiQuery): Promise<RegisterNarPsiDTO> {
    const kini = now();
    const bulanKini = rsDayKey(kini).slice(0, 7);
    if (query.bulan > bulanKini) throw Errors.validation("Bulan laporan belum berjalan");

    const dari = rsStartOfDay(`${query.bulan}-01`);
    const sampai = rsStartOfDay(`${bulanBerikut(query.bulan)}-01`);
    if (!dari || !sampai) throw Errors.validation("Bulan tidak valid");

    const obat = (await dal.listObatNarPsi())
      .map((o) => ({ o, kategori: kategoriOf(o.golongan) }))
      .filter((x): x is { o: ObatRow; kategori: NarPsiKategori } => x.kategori !== null);
    const ids = obat.map((x) => x.o.id);

    const [balances, gerak, sisa] = await Promise.all([
      dal.listBalances(ids),
      dal.listMovementsSince(ids, dari),
      dal.listSisaDibuang(obat.map((x) => x.o.kode), dari, sampai),
    ]);

    const lokasiId = query.lokasiId ?? null;
    const dalam = (loc: string | null) => loc !== null && (lokasiId === null || loc === lokasiId);

    // Nama lokasi (pilihan saringan + kolom asal/tujuan).
    const locIds = new Set<string>();
    for (const b of balances) locIds.add(b.locationId);
    for (const m of gerak) {
      if (m.fromLocationId) locIds.add(m.fromLocationId);
      if (m.toLocationId) locIds.add(m.toLocationId);
    }
    const namaLoc = new Map((await dal.findLocationNames([...locIds])).map((l) => [l.id, l.nama]));

    // Identitas resep untuk baris dispensing & pembaliknya (bulan ini saja).
    const resepIds = new Set<string>();
    for (const m of gerak) {
      if (m.createdAt < sampai && m.refId && REF_RESEP.includes(m.refType ?? "")) {
        resepIds.add(m.refId);
      }
    }
    const resepAsal = new Map((await dal.listResepIdentitas([...resepIds])).map((r) => [r.id, r]));
    const identitas = new Map<string, RegisterNpResepDTO>(
      [...resepAsal.values()].map((r) => {
        const d = r.dispensings[0];
        return [r.id, {
          resepId: r.id,
          noRM: r.kunjungan.pasien.noRm,
          namaPasien: r.kunjungan.pasien.nama,
          dokter: r.penulis,
          apoteker: d?.apoteker ?? null,
          petugas2: d?.petugas2Nar ?? null,
          doubleCheck: d?.narDoubleCheck ?? null,
          penerima: d?.penerimaNama ?? null,
        }];
      }),
    );

    const balPerItem = new Map<string, { qty: number; rop: number; ada: boolean }>();
    for (const b of balances) {
      if (!dalam(b.locationId)) continue;
      const cur = balPerItem.get(b.itemId) ?? { qty: 0, rop: 0, ada: false };
      balPerItem.set(b.itemId, { qty: cur.qty + b.qtyOnHand, rop: cur.rop + b.reorderPoint, ada: true });
    }
    const gerakPerItem = new Map<string, typeof gerak>();
    for (const m of gerak) {
      const arr = gerakPerItem.get(m.itemId);
      if (arr) arr.push(m); else gerakPerItem.set(m.itemId, [m]);
    }

    const hasil: RegisterNpObatDTO[] = obat.map(({ o, kategori }) => {
      const bal = balPerItem.get(o.id) ?? { qty: 0, rop: 0, ada: false };
      const semua = gerakPerItem.get(o.id) ?? [];

      // Saldo awal = saldo kini − Σ delta sejak awal bulan.
      let deltaSejakAwal = 0;
      for (const m of semua) {
        const u = urai(m, dalam);
        deltaSejakAwal += u.masuk - u.keluar + u.sesuai;
      }
      const awal = bal.qty - deltaSejakAwal;

      let saldo = awal, masuk = 0, keluar = 0, sesuai = 0, keluarResep = 0, kembali = 0;
      const mutasi: RegisterNpMutasiDTO[] = [];
      for (const m of semua) {
        if (m.createdAt >= sampai) break; // urut naik → sisanya sesudah bulan laporan
        const u = urai(m, dalam);
        const delta = u.masuk - u.keluar + u.sesuai;
        // Di satu lokasi, mutasi yang tak menyentuh lokasi itu tidak masuk kartu stok.
        if (lokasiId !== null && !dalam(m.fromLocationId) && !dalam(m.toLocationId)) continue;
        saldo += delta;
        masuk += u.masuk;
        keluar += u.keluar;
        sesuai += u.sesuai;
        const pembalikan = m.refType === REF_PEMBALIKAN;
        const resep = identitas.get(m.refId ?? "") ?? null;
        if (m.jenis === "OUT" && KELUAR_RESEP.includes(m.refType ?? "")) keluarResep += u.keluar;
        if (m.jenis === "IN" && KEMBALI_RESEP.includes(m.refType ?? "")) kembali += u.masuk;
        mutasi.push({
          id: m.id,
          waktu: m.createdAt.toISOString(),
          jenis: m.jenis as MutasiJenis,
          delta,
          saldo,
          refType: m.refType,
          refNo: m.refNo,
          lokasiAsal: m.fromLocationId ? namaLoc.get(m.fromLocationId) ?? null : null,
          lokasiTujuan: m.toLocationId ? namaLoc.get(m.toLocationId) ?? null : null,
          petugas: m.petugas,
          alasan: m.alasan,
          batch: batchMutasi(m, resepAsal.get(m.refId ?? ""), o.kode),
          pembalikan,
          resep,
        });
      }

      const batalKeluar = Math.min(kembali, keluarResep);

      return {
        obatId: o.id,
        kode: o.kode,
        nama: o.namaGenerik || o.namaDagang || o.kode,
        namaDagang: o.namaDagang,
        kekuatan: o.kekuatan,
        bentuk: o.bentuk,
        satuan: o.satuanTerkecil ?? "unit",
        golongan: o.golongan ?? "",
        kategori,
        punyaStok: bal.ada || mutasi.length > 0,
        rop: bal.rop,
        saldoKini: bal.qty,
        awal,
        masuk: masuk - batalKeluar,
        keluar: keluar - batalKeluar,
        penyesuaian: sesuai,
        akhir: saldo,
        keluarResep: keluarResep - batalKeluar,
        mutasi,
        sisaDibuang: sisa.filter((s) => s.kodeObat === o.kode).map(({ kodeObat: _kode, waktu, saksi, ...s }) => ({
          ...s, waktu: waktu.toISOString(), saksi: saksi || null,
        })),
      };
    });

    hasil.sort((a, b) => a.kategori.localeCompare(b.kategori) || a.nama.localeCompare(b.nama, "id"));

    return {
      bulan: query.bulan,
      dari: dari.toISOString(),
      sampai: sampai.toISOString(),
      berjalan: query.bulan === bulanKini,
      lokasiId,
      lokasi: [...namaLoc].map(([id, nama]) => ({ id, nama })).sort((a, b) => a.nama.localeCompare(b.nama, "id")),
      obat: hasil,
      dibuatAt: kini.toISOString(),
    };
  }

  return { laporan };
}

export const registerNarPsiService = makeRegisterNarPsiService();
