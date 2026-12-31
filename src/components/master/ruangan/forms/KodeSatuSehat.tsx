import { Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { kodeRuangan, type DaftarKode } from "@/lib/ruangan/kodeSatuSehat";

const NAMA_DAFTAR: Record<DaftarKode, string> = { kemenkes: "Kemenkes", hl7: "HL7" };

export function KodeSatuSehat({ jenis }: { jenis: string }) {
  const kode = kodeRuangan(jenis);
  return (
    <section aria-label="Kode SATUSEHAT" aria-live="polite" className="mt-3 rounded-xl bg-teal-50/60 px-3 py-2.5">
      <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-600">
        <Send aria-hidden="true" size={12} className="text-teal-600" />
        <span className="font-semibold text-slate-800">Kode SATUSEHAT</span>
        {kode.length > 0
          ? "terisi sendiri dari Jenis Ruangan dan ikut terkirim bersama ruangannya."
          : "belum tersedia untuk jenis ini. Ruangannya tetap terkirim dengan namanya."}
      </p>
      {kode.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {kode.map((k) => (
            <li key={k.daftar} className="flex min-w-0 items-center gap-1.5 rounded-lg bg-white py-1 pr-2.5 pl-1 text-[11px] ring-1 ring-teal-200/70 ring-inset">
              <Badge variant="secondary" className="bg-teal-700 text-white tabular-nums">{k.kode}</Badge>
              <span className="min-w-0 wrap-break-word text-slate-800">{k.nama}</span>
              <span className="text-slate-500">{NAMA_DAFTAR[k.daftar]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
