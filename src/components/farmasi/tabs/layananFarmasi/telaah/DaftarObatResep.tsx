"use client";

// Resep yang sedang ditelaah — apoteker perlu melihat obat, dosis, signa, rute & jumlah SAMBIL
// mencentang kajian. Wadah lebar → tabel (region bergulir, kepala lengket); sempit → kartu.
// Konteks dari dokter (catatan, kondisi ginjal/kehamilan/menyusui, kontak) tampil di atasnya.

import { FileText, Phone } from "lucide-react";
import type { FarmasiOrder } from "@/components/farmasi/farmasiShared";
import { Bagian, Info, PenandaObat, satuan } from "../layananShared";

export default function DaftarObatResep({ order }: { order: FarmasiOrder }) {
  const kondisi = [
    order.kondisiGinjal    && { label: "Fungsi ginjal", nilai: order.kondisiGinjal },
    order.kondisiKehamilan && { label: "Kehamilan",     nilai: order.kondisiKehamilan },
    order.kondisiMenyusui  && { label: "Menyusui",      nilai: order.kondisiMenyusui },
  ].filter(Boolean) as { label: string; nilai: string }[];
  const adaKonteks = kondisi.length > 0 || !!order.catatanResep || !!order.penulisKontak;

  return (
    <Bagian
      id="telaah-resep"
      ikon={FileText}
      judul="Resep yang ditelaah"
      keterangan={<>{order.items.length} obat · ditulis {order.dokterPeminta}</>}
    >
      {adaKonteks && (
        <dl className="mb-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-slate-50 px-3 py-2.5 @2xl:grid-cols-4">
          {kondisi.map((k) => <Info key={k.label} label={k.label}>{k.nilai}</Info>)}
          {order.penulisKontak && (
            <Info label="Kontak dokter">
              <a href={`tel:${order.penulisKontak.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-sky-700 tabular-nums underline-offset-2 hover:underline">
                <Phone aria-hidden="true" className="size-3" />{order.penulisKontak}
              </a>
            </Info>
          )}
          {order.catatanResep && <Info label="Catatan dokter" className="col-span-full">{order.catatanResep}</Info>}
        </dl>
      )}

      {/* Wadah lebar — tabel */}
      <div
        role="region"
        aria-labelledby="telaah-resep"
        tabIndex={0}
        className="hidden max-h-88 overflow-auto rounded-lg border border-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-ring @3xl:block"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs">
          <caption className="sr-only">Daftar obat pada resep {order.noOrder}</caption>
          <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] text-slate-500">
            <tr>
              {["Obat", "Dosis", "Signa & aturan pakai", "Rute", "Jumlah"].map((h, i) => (
                <th key={h} scope="col" className={i === 4 ? "border-b border-slate-200 px-3 py-2 text-right font-medium" : "border-b border-slate-200 px-3 py-2 font-medium"}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.items.map((it) => (
              <tr key={it.id} className={it.isHAM ? "bg-rose-50/40" : undefined}>
                <th scope="row" className="border-b border-slate-100 px-3 py-2 align-top font-normal">
                  <span className="block font-semibold text-slate-900">{it.namaObat}</span>
                  <PenandaObat item={it} className="mt-1" />
                </th>
                <td className="border-b border-slate-100 px-3 py-2 align-top text-slate-700">
                  {it.dosis || "—"}
                  {it.dosisSekali && <span className="block text-[11px] text-slate-500">Sekali minum {it.dosisSekali}</span>}
                </td>
                <td className="border-b border-slate-100 px-3 py-2 align-top text-slate-700">
                  <span className="font-medium text-slate-900">{it.signa || "—"}</span>
                  {it.aturanPakai && <span className="block text-[11px] text-slate-500">{it.aturanPakai}</span>}
                </td>
                <td className="border-b border-slate-100 px-3 py-2 align-top text-slate-700">{it.rute || "—"}</td>
                <td className="border-b border-slate-100 px-3 py-2 text-right align-top font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                  {it.jumlah} <span className="font-normal text-slate-500">{satuan(it)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Wadah sempit — kartu */}
      <ul className="space-y-2 @3xl:hidden">
        {order.items.map((it) => (
          <li key={it.id} className={it.isHAM ? "rounded-lg border border-rose-200 bg-rose-50/40 px-3 py-2.5" : "rounded-lg border border-slate-200 px-3 py-2.5"}>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-xs font-semibold text-slate-900">{it.namaObat}</p>
              <p className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums">
                {it.jumlah} <span className="font-normal text-slate-500">{satuan(it)}</span>
              </p>
            </div>
            <PenandaObat item={it} className="mt-1" />
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
              <Info label="Dosis">{it.dosis || "—"}{it.dosisSekali ? ` · sekali ${it.dosisSekali}` : ""}</Info>
              <Info label="Rute">{it.rute || "—"}</Info>
              <Info label="Signa" className="col-span-2">{it.signa || "—"}{it.aturanPakai ? ` · ${it.aturanPakai}` : ""}</Info>
            </dl>
          </li>
        ))}
      </ul>
    </Bagian>
  );
}
