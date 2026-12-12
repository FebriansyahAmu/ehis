"use client";

// Editor daftar intervensi per sasaran, dikelompokkan seperti SIKI: Observasi · Terapeutik ·
// Edukasi · Kolaborasi. Enter di isian baru menambah baris; tiap baris bisa dihapus.

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmen } from "../../riUi";
import { KATEGORI_INTERVENSI, type Intervensi, type KategoriIntervensi } from "./carePlanShared";

const KAT_AKTIF = KATEGORI_INTERVENSI as readonly KategoriIntervensi[];

export default function IntervensiEditor({
  value, onChange,
}: {
  value: Intervensi[];
  onChange: (v: Intervensi[]) => void;
}) {
  const [kategori, setKategori] = useState<KategoriIntervensi>("Observasi");
  const [teks, setTeks] = useState("");

  function tambah() {
    const t = teks.trim();
    if (!t) return;
    onChange([...value, { kategori, teks: t }]);
    setTeks("");
  }

  const kelompok = [...KAT_AKTIF, "Lainnya" as const]
    .map((k) => ({ k, items: value.map((v, i) => ({ v, i })).filter((x) => x.v.kategori === k) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="grid gap-2">
      {kelompok.length > 0 && (
        <div className="grid gap-2 rounded-lg border border-slate-200 p-2.5">
          {kelompok.map((g) => (
            <div key={g.k}>
              <p className="mb-1 text-[11px] font-medium text-slate-500">{g.k}</p>
              <ul className="grid gap-1">
                {g.items.map(({ v, i }) => (
                  <li key={i} className="group flex items-start gap-2 text-xs text-slate-800">
                    <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-slate-400" />
                    <span className="min-w-0 flex-1">{v.teks}</span>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Hapus intervensi ${v.teks}`}
                      className="text-slate-400 hover:text-red-600"
                      onClick={() => onChange(value.filter((_, j) => j !== i))}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-2">
        <Segmen<KategoriIntervensi>
          label="Kategori intervensi"
          value={kategori}
          onChange={setKategori}
          opsi={KAT_AKTIF.map((k) => ({ value: k, label: k }))}
        />
        <div className="flex gap-2">
          <Input
            aria-label={`Intervensi ${kategori.toLowerCase()} baru`}
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); tambah(); } }}
            placeholder={`Intervensi ${kategori.toLowerCase()}, lalu Enter`}
            className="h-8 text-sm"
          />
          <Button type="button" size="xs" variant="outline" className="h-8" onClick={tambah}>
            <Plus /> Tambah
          </Button>
        </div>
      </div>
    </div>
  );
}
