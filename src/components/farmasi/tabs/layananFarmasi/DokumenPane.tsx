"use client";

// Dokumen resep yang bisa dicetak: resep (A4 + TTE dokter), label obat, etiket aturan pakai
// (thermal / A4). Kwitansi diterbitkan Kasir, bukan dari Farmasi.

import { useMemo, useState } from "react";
import { BookOpen, FileText, Printer, Receipt, Tag, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPatientInfo, type FarmasiOrder } from "@/components/farmasi/farmasiShared";
import ResepCetakModal from "@/components/shared/resep/ResepCetakModal";
import type { ResepCetakData } from "@/components/shared/resep/ResepCetakTemplate";
import { EtiketCetakModal, LabelCetakModal } from "./labelEtiketCetak";
import { Info } from "./layananShared";

function toIso(tanggal: string): string {
  const d = new Date(tanggal);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/** FarmasiOrder → ResepCetakData (template A4). */
function buildResepCetakData(order: FarmasiOrder): ResepCetakData {
  const patient = getPatientInfo(order.noRM);
  const tanggalIso = order.tteSignedAt ?? toIso(order.tanggal);
  return {
    noResep: order.noOrder,
    tanggal: tanggalIso,
    pasien: {
      nama: order.namaPasien,
      noRM: order.noRM,
      usia: patient?.usia,
      jenisKelamin: patient?.jenisKelamin,
      unit: order.unit,
    },
    dokter: order.dokterPeminta,
    dokterKontak: order.penulisKontak,
    depo: order.depoNama || "Depo Farmasi",
    catatan: order.catatanResep,
    kondisi: {
      ginjal: order.kondisiGinjal,
      kehamilan: order.kondisiKehamilan,
      menyusui: order.kondisiMenyusui,
    },
    items: order.items.map((it) => ({
      namaObat: it.namaObat,
      dosis: it.dosis || undefined,
      dosisSekali: it.dosisSekali,
      signa: it.signa,
      jumlah: it.jumlah,
      rute: it.rute || undefined,
      aturanPakai: it.aturanPakai,
      kategori: it.kategori,
    })),
    tte: {
      token: order.tteToken ?? "",
      signedBy: order.tteSignedBy ?? order.dokterPeminta,
      signedAt: order.tteSignedAt ?? tanggalIso,
    },
  };
}

type DocKind = "resep" | "label" | "etiket";

const DOCS: { kind: DocKind; ikon: LucideIcon; judul: string; ket: (o: FarmasiOrder) => string; kertas: string }[] = [
  { kind: "resep",  ikon: FileText, judul: "Resep",               ket: (o) => `${o.items.length} obat · ${o.dokterPeminta}${o.tteToken ? " · bertanda tangan elektronik" : ""}`, kertas: "A4" },
  { kind: "label",  ikon: Tag,      judul: "Label obat",          ket: (o) => `${o.items.length} label · identitas pasien + obat`,                                            kertas: "Thermal / A4" },
  { kind: "etiket", ikon: BookOpen, judul: "Etiket aturan pakai", ket: (o) => `${o.items.length} etiket · putih obat dalam, biru obat luar`,                                  kertas: "Thermal / A4" },
];

export default function DokumenPane({ order }: { order: FarmasiOrder }) {
  const patient = getPatientInfo(order.noRM);
  const [cetak, setCetak] = useState<DocKind | null>(null);
  const cetakData = useMemo(() => buildResepCetakData(order), [order]);
  const ruang = patient?.ruangan ? `${patient.ruangan}${patient.noBed ? ` · ${patient.noBed}` : ""}` : null;

  return (
    <div className="@container space-y-4">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3 @2xl:grid-cols-4">
        <Info label="Pasien">{order.namaPasien}<span className="block text-[11px] font-normal text-slate-500 tabular-nums">{order.noRM}</span></Info>
        <Info label="No. resep"><span className="tabular-nums">{order.noOrder}</span></Info>
        <Info label="Tanggal"><span className="tabular-nums">{order.tanggal} · {order.jam}</span></Info>
        <Info label="Asal">{order.unit}{ruang ? ` · ${ruang}` : ""}</Info>
      </dl>

      <section aria-labelledby="dok-judul" className="rounded-xl border border-slate-200 bg-white">
        <h3 id="dok-judul" className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">Dokumen cetak</h3>
        <ul className="divide-y divide-slate-100">
          {DOCS.map(({ kind, ikon: Ikon, judul, ket, kertas }) => (
            <li key={kind} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
                <Ikon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900">{judul}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">{ket(order)} · {kertas}</p>
              </div>
              <Button type="button" size="xs" variant="outline" className="bg-white" onClick={() => setCetak(kind)} aria-label={`Pratinjau & cetak ${judul.toLowerCase()}`}>
                <Printer />Pratinjau & cetak
              </Button>
            </li>
          ))}
          <li className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
              <Receipt className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-500">Kwitansi pembayaran</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Diterbitkan Kasir dari tagihan kunjungan.</p>
            </div>
          </li>
        </ul>
      </section>

      <ResepCetakModal  open={cetak === "resep"}  onClose={() => setCetak(null)} data={cetakData} />
      <LabelCetakModal  open={cetak === "label"}  onClose={() => setCetak(null)} order={order} />
      <EtiketCetakModal open={cetak === "etiket"} onClose={() => setCetak(null)} order={order} />
    </div>
  );
}
