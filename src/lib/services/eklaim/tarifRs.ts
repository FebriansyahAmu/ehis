import "server-only";

/**
 * `tarif_rs` 18 kategori dari tagihan episode (C-D03). Sumber = baris invoice semua kunjungan episode
 * (Final = snapshot beku InvoiceItem; Draft = proyeksi hidup — klaim hanya boleh dibuat bila Final).
 * Nilai = tarif RS BRUTO (qty × harga, sebelum diskon pasien); baris void dikeluarkan.
 *
 * Pemetaan = DATA (`eklaim.tarif_rs_peta`), bukan konstanta: kategori billing, kategori master tindakan,
 * kelas kamar (ICU → rawat_intensif), dan jenis obat/BMHP (implan → alkes). Baris tanpa pemetaan
 * dikembalikan di `tidakTerpetakan` dan memblokir pengiriman (Σ 18 kategori harus = total bruto).
 *
 * Akomodasi dipetakan PER HARI menurut kelas ruangan hari itu (segmenRawat — aturan yang sama dengan tagihan
 * dan `icu_los`). HCU mengikuti kebijakan Konfigurasi E-Klaim: dihitung ICU → seperti ICU; tidak → kamar.
 */

import { billingInvoiceService } from "@/lib/services/billing/billingInvoiceService";
import * as konfigurasiDal from "@/lib/dal/eklaim/konfigurasiDal";
import * as sumberDal from "@/lib/dal/eklaim/sumberDal";
import { TARIF_RS_KUNCI, type TarifRsDTO, type TarifRsKunci } from "@/lib/schemas/eklaim/klaim";

export interface RefInvoice {
  kunjunganId: string;
  invoiceId: string | null;
  lifecycle: "Draft" | "Final";
  version: number;
}

export interface AnggotaTarif {
  id: string;
  /** Kelas ruangan per tanggal hari rawat "YYYY-MM-DD" (RI; kosong untuk RJ/IGD). */
  kelasHari: ReadonlyMap<string, string | null>;
  /** Kelas kunjungan sekarang — cadangan bila tanggal baris akomodasi tidak ada di `kelasHari`. */
  kelasKini: string | null;
}

export interface HasilTarifRs {
  dto: TarifRsDTO;
  /** Nilai siap kirim (C-D02 `tarif_rs`). */
  ws: Record<TarifRsKunci, number>;
  invoiceRefs: RefInvoice[];
  untariffed: number;
}

const KUNCI = new Set<string>(TARIF_RS_KUNCI);
const LABEL_JENIS: Record<string, string> = {
  kategori_billing: "Tagihan",
  kategori_tindakan: "Tindakan",
  kelas_akomodasi: "Akomodasi",
  sumber_obat: "Obat/BMHP",
};

const rapikan = (s: string) => (s === "*" ? "kelas lainnya" : s.replace(/_/g, " "));

/** Nilai peta `kelas_akomodasi` untuk kelas ruangan: HCU ditentukan kebijakan Konfigurasi, bukan baris peta. */
const kelasPeta = (kelas: string, hcuIcu: boolean) => (kelas === "HCU" ? (hcuIcu ? "ICU" : "*") : kelas);

export async function hitungTarifRs(anggota: AnggotaTarif[], opsi: { hcuIcu: boolean }): Promise<HasilTarifRs> {
  const [states, peta] = await Promise.all([
    Promise.all(anggota.map((a) => billingInvoiceService.getInvoiceState(a.id))),
    konfigurasiDal.listTarifPeta(),
  ]);
  const petaBerlaku = peta.filter((p) => KUNCI.has(p.kunci) && !(p.jenis === "kelas_akomodasi" && p.nilai === "HCU"));
  const cari = new Map(petaBerlaku.map((p) => [`${p.jenis}|${p.nilai}`, p.kunci as TarifRsKunci]));
  const kunciKelas = (kelas: string) => cari.get(`kelas_akomodasi|${kelasPeta(kelas, opsi.hcuIcu)}`) ?? cari.get("kelas_akomodasi|*");
  const perAnggota = new Map(anggota.map((a) => [a.id, a]));

  // Rincian sumber per baris (tindakan → kategori master, BMHP → implan).
  const items = states.flatMap((s) => s.items.filter((i) => !i.voided).map((i) => ({ kid: s.kunjunganId, i })));
  const tindakanIds = items.filter((x) => x.i.sourceRef.startsWith("tindakan:")).map((x) => x.i.sourceRef.split(":")[1]);
  const bmhpItemIds = items.filter((x) => x.i.sourceRef.startsWith("bmhp:")).map((x) => x.i.sourceRef.split(":")[2]);
  const [tindakan, implan] = await Promise.all([sumberDal.listTindakanKategori(tindakanIds), sumberDal.listBmhpImplan(bmhpItemIds)]);
  const katTindakan = new Map(tindakan.map((t) => [t.id, t.kategori]));

  const nilai = Object.fromEntries(TARIF_RS_KUNCI.map((k) => [k, 0])) as Record<TarifRsKunci, number>;
  const tidakTerpetakan: TarifRsDTO["tidakTerpetakan"] = [];
  let untariffed = 0;

  for (const { kid, i } of items) {
    if (i.untariffed) untariffed += 1;
    const jumlah = Math.round(i.qty * i.hargaSatuan);
    if (jumlah === 0) continue;
    let kunci: TarifRsKunci | undefined;
    let asal = i.kategori as string;
    if (i.kategori === "Akomodasi") {
      const a = perAnggota.get(kid);
      const tgl = i.sourceRef.startsWith("akomodasi:") ? i.sourceRef.split(":")[2] : undefined;
      const kelasHariItu = tgl ? a?.kelasHari.get(tgl) : undefined; // null = hari tanpa kelas tercatat (tetap dipakai)
      const kelas = (kelasHariItu !== undefined ? kelasHariItu : a?.kelasKini) ?? "*";
      kunci = kunciKelas(kelas);
      if (kelas !== "*") asal = `Akomodasi ${rapikan(kelas)}`;
    } else if (i.kategori === "Tindakan") {
      const kat = katTindakan.get(i.sourceRef.split(":")[1]);
      asal = kat ? `Tindakan ${rapikan(kat)}` : "Tindakan";
      kunci = kat ? cari.get(`kategori_tindakan|${kat}`) : undefined;
    } else if (i.sourceRef.startsWith("resep:")) {
      kunci = cari.get("sumber_obat|resep");
    } else if (i.sourceRef.startsWith("bmhp:")) {
      kunci = cari.get(implan.get(i.sourceRef.split(":")[2]) ? "sumber_obat|bmhp_implan" : "sumber_obat|bmhp");
    } else {
      kunci = cari.get(`kategori_billing|${i.kategori}`);
    }
    if (kunci) nilai[kunci] += jumlah;
    else tidakTerpetakan.push({ deskripsi: i.nama, kategoriBilling: asal, nilai: jumlah });
  }

  const sumber = new Map<TarifRsKunci, string[]>();
  const tambahSumber = (k: TarifRsKunci, teks: string) => sumber.set(k, [...(sumber.get(k) ?? []), teks]);
  for (const p of petaBerlaku) tambahSumber(p.kunci as TarifRsKunci, `${LABEL_JENIS[p.jenis] ?? p.jenis}: ${rapikan(p.nilai)}`);
  const kunciHcu = kunciKelas("HCU");
  if (kunciHcu) tambahSumber(kunciHcu, `Akomodasi: HCU (${opsi.hcuIcu ? "dihitung ICU" : "tidak dihitung ICU"} — Konfigurasi)`);

  const baris = TARIF_RS_KUNCI.map((kunci) => ({ kunci, nilai: nilai[kunci], sumber: sumber.get(kunci) ?? [] }));
  const totalBruto = baris.reduce((s, b) => s + b.nilai, 0) + tidakTerpetakan.reduce((s, b) => s + b.nilai, 0);
  return {
    dto: { baris, totalBruto, tidakTerpetakan, invoiceFinal: states.every((s) => s.lifecycle === "Final") },
    ws: nilai,
    invoiceRefs: states.map((s) => ({ kunjunganId: s.kunjunganId, invoiceId: s.invoiceId, lifecycle: s.lifecycle, version: s.version })),
    untariffed,
  };
}
