"use client";

import { FileText, Phone } from "lucide-react";
import type { FarmasiOrder, FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import { tulisKreatinin } from "@/components/shared/ginjal/RingkasanGinjal";
import { labelUsia } from "@/lib/pasien/usia";
import { localYmd, waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { Bagian, Info, PenandaObat, satuan } from "../layananShared";

const JENIS_KELAMIN = { L: "Laki-laki", P: "Perempuan" };

function Berat({ berat }: { berat: NonNullable<FarmasiOrder["kondisi"]>["berat"] }) {
  if (!berat) return <span className="text-amber-800">Belum diukur</span>;
  return (
    <span className="tabular-nums">
      {berat.kg.toLocaleString("id-ID")} kg
      <span className="block text-[11px] font-normal text-slate-500">diukur {waktuSingkat(berat.pada)}</span>
    </span>
  );
}

function Ginjal({ ginjal }: { ginjal: NonNullable<FarmasiOrder["kondisi"]>["ginjal"] }) {
  if (!ginjal) return <span className="text-amber-800">Belum ada kreatinin</span>;
  return (
    <span className="tabular-nums">
      {ginjal.egfr === null ? "Tidak dihitung" : `${ginjal.egfr} mL/menit/1,73 m²`}
      <span className="block text-[11px] font-normal text-slate-600">{tulisKreatinin(ginjal)}</span>
    </span>
  );
}

function Stok({ item: { stok, jumlah, sudahDiganti } }: { item: FarmasiOrderItem }) {
  if (stok === null) return <span className="text-slate-500">Tidak tercatat</span>;
  const kurang = stok < jumlah - sudahDiganti;
  return <span className={cn(kurang && "font-semibold text-amber-800")}>{stok}{kurang && " (kurang)"}</span>;
}

const latar = ({ alergi, isHAM }: FarmasiOrderItem): string | undefined =>
  alergi.length > 0 ? "bg-rose-50" : isHAM ? "bg-rose-50/40" : undefined;

function CocokAlergi({ alergi }: Pick<FarmasiOrderItem, "alergi">) {
  return alergi.length > 0 && (
    <span className="mt-1 block text-[11px] font-semibold text-rose-800">Cocok dengan alergi {alergi.map((a) => a.allergen).join(", ")}</span>
  );
}

export default function DaftarObatResep({ order }: { order: FarmasiOrder }) {
  const kondisi = [
    order.kondisiGinjal    && { label: "Fungsi ginjal menurut dokter", nilai: order.kondisiGinjal },
    order.kondisiKehamilan && { label: "Kehamilan",     nilai: order.kondisiKehamilan },
    order.kondisiMenyusui  && { label: "Menyusui",      nilai: order.kondisiMenyusui },
  ].filter(Boolean) as { label: string; nilai: string }[];

  return (
    <Bagian
      id="telaah-resep"
      ikon={FileText}
      judul="Resep yang ditelaah"
      keterangan={<>{order.items.length} obat, ditulis {order.dokterPeminta}</>}
    >
      <dl className="mb-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-slate-50 px-3 py-2.5 @2xl:grid-cols-4">
        <Info label="Umur">
          {labelUsia(order.tanggalLahir, localYmd(new Date())) ?? <span className="text-amber-800">Tanggal lahir belum diisi</span>}
        </Info>
        <Info label="Jenis kelamin">{order.jenisKelamin ? JENIS_KELAMIN[order.jenisKelamin] : "—"}</Info>
        <Info label="Berat badan"><Berat berat={order.kondisi?.berat ?? null} /></Info>
        <Info label="eGFR"><Ginjal ginjal={order.kondisi?.ginjal ?? null} /></Info>
        <Info label="Asal">{order.kondisi?.ruangan ?? order.unit}</Info>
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
              {["Obat", "Dosis", "Signa dan aturan pakai", "Rute", "Jumlah", "Stok depo"].map((h, i) => (
                <th key={h} scope="col" className={i >= 4 ? "border-b border-slate-200 px-3 py-2 text-right font-medium" : "border-b border-slate-200 px-3 py-2 font-medium"}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.items.map((it) => (
              <tr key={it.id} className={latar(it)}>
                <th scope="row" className="border-b border-slate-100 px-3 py-2 align-top font-normal">
                  <span className="block font-semibold text-slate-900">{it.namaObat}</span>
                  <PenandaObat item={it} className="mt-1" />
                  <CocokAlergi alergi={it.alergi} />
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
                <td className="border-b border-slate-100 px-3 py-2 text-right align-top whitespace-nowrap text-slate-700 tabular-nums"><Stok item={it} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 @3xl:hidden">
        {order.items.map((it) => (
          <li key={it.id} className={cn("rounded-lg border px-3 py-2.5", latar(it) ? "border-rose-200" : "border-slate-200", latar(it))}>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-xs font-semibold text-slate-900">{it.namaObat}</p>
              <p className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums">
                {it.jumlah} <span className="font-normal text-slate-500">{satuan(it)}</span>
              </p>
            </div>
            <PenandaObat item={it} className="mt-1" />
            <CocokAlergi alergi={it.alergi} />
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
              <Info label="Dosis">{it.dosis || "—"}{it.dosisSekali ? ` · sekali ${it.dosisSekali}` : ""}</Info>
              <Info label="Rute">{it.rute || "—"}</Info>
              <Info label="Stok depo"><Stok item={it} /></Info>
              <Info label="Signa">{it.signa || "—"}{it.aturanPakai ? ` · ${it.aturanPakai}` : ""}</Info>
            </dl>
          </li>
        ))}
      </ul>
    </Bagian>
  );
}
