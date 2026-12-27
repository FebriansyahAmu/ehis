"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { berlakuDi } from "@/lib/master/layananUnit/berlaku";
import { balikkanSemua, hitungSel, keadaan, ruanganTertaut, type Peta } from "@/lib/master/layananUnit/peta";
import type { KelompokLayanan } from "@/lib/master/layananUnit/tampilan";
import type { BarisLayananDTO } from "@/lib/schemas/master/layananUnit/matriks";
import { cn } from "@/lib/ui/utils";
import type { UbahMatriks } from "../matriks/BarisLayanan";
import { BARIS_SEKALI, IKON_JENIS } from "../matriks/KelompokMatriks";
import { CENTANG } from "../matriks/SelMatriks";
import type { RuanganLayanan } from "../useMatriksLayanan";
import { PilihRuangan } from "./PilihRuangan";

interface Props {
  kelompok: readonly KelompokLayanan[];
  ruangan: readonly RuanganLayanan[];
  peta: Peta;
  jumlah: ReadonlyMap<string, number>;
  saringan: string;
  onUbah?: UbahMatriks;
}

export function PerRuangan({ kelompok, ruangan, peta, jumlah, saringan, onUbah }: Props) {
  const [idPilihan, setIdPilihan] = useState<string | null>(null);
  const dipilih = ruangan.find((r) => r.id === idPilihan) ?? ruangan[0];
  const berlaku = kelompok
    .map((k) => ({ ...k, baris: k.baris.filter((b) => berlakuDi(b.jenis, dipilih.tipe) || ruanganTertaut(peta, b.id).has(dipilih.id)) }))
    .filter((k) => k.baris.length > 0);

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 border-b border-slate-100 p-3 @lg:flex-row @lg:items-center @lg:justify-between">
        <PilihRuangan ruangan={ruangan} dipilih={dipilih} jumlah={jumlah} onPilih={setIdPilihan} />
        <p className="m-xs text-muted-foreground tabular-nums">
          {dipilih.unitNama} · {jumlah.get(dipilih.id) ?? 0} layanan dikerjakan di sini
        </p>
      </div>
      {berlaku.length === 0 ? (
        <p className="px-4 py-12 text-center m-xs text-muted-foreground">Tidak ada layanan yang cocok untuk {dipilih.nama}</p>
      ) : (
        <div key={`${dipilih.id}-${saringan}`} className="relative flex flex-1 flex-col gap-4 overflow-y-auto p-3 lg:min-h-0">
          {berlaku.map((k) => (
            <KelompokRuangan key={k.kategori} kelompok={k} ruangan={dipilih} peta={peta} onUbah={onUbah} />
          ))}
        </div>
      )}
    </div>
  );
}

function KelompokRuangan({ kelompok, ruangan, peta, onUbah }: { kelompok: KelompokLayanan; ruangan: RuanganLayanan; peta: Peta; onUbah?: UbahMatriks }) {
  const id = useId();
  const [batas, setBatas] = useState(BARIS_SEKALI);
  const { label, jenis, baris } = kelompok;
  const hitungan = hitungSel(peta, baris, [ruangan]);
  const Ikon = IKON_JENIS[jenis];
  const sisa = baris.length - batas;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-1.5">
      <header className="flex items-center gap-2">
        <Ikon aria-hidden="true" className="size-3.5 text-slate-600" />
        <h4 id={id} className="m-xs font-semibold text-slate-900">
          {label}
        </h4>
        <span className="m-mini text-slate-600 tabular-nums">
          {hitungan.isi}/{hitungan.total}
        </span>
        {onUbah && (
          <Button type="button" variant="ghost" size="xs" onClick={() => onUbah(balikkanSemua(peta, baris, [ruangan]))} className="ml-auto text-emerald-800">
            {keadaan(hitungan) === "semua" ? "Lepas semua" : "Pilih semua"}
          </Button>
        )}
      </header>
      <ul className="grid grid-cols-1 gap-1.5 @lg:grid-cols-2 @4xl:grid-cols-3">
        {baris.slice(0, batas).map((b) => (
          <KartuLayanan key={b.id} baris={b} ruangan={ruangan} terisi={ruanganTertaut(peta, b.id).has(ruangan.id)} onUbah={onUbah} />
        ))}
      </ul>
      {sisa > 0 && (
        <Button type="button" variant="secondary" size="xs" onClick={() => setBatas((lama) => lama + BARIS_SEKALI)} className="self-start">
          Tampilkan {Math.min(sisa, BARIS_SEKALI)} dari {sisa} lagi
        </Button>
      )}
    </section>
  );
}

function KartuLayanan({ baris, ruangan, terisi, onUbah }: { baris: BarisLayananDTO; ruangan: RuanganLayanan; terisi: boolean; onUbah?: UbahMatriks }) {
  const id = useId();
  return (
    <li
      className={cn(
        "relative flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 transition-colors",
        terisi ? "bg-emerald-50" : "bg-slate-50",
        onUbah && (terisi ? "hover:bg-emerald-100/70" : "hover:bg-slate-100"),
      )}
    >
      <Checkbox
        id={id}
        checked={CENTANG[terisi ? "semua" : "kosong"]}
        aria-readonly={!onUbah || undefined}
        onCheckedChange={onUbah && (() => onUbah({ boleh: !terisi, baris: [{ id: baris.id, jenis: baris.jenis, ruanganIds: [ruangan.id] }] }))}
        className="border-slate-400 bg-white shadow-none"
      />
      <label htmlFor={id} className={cn("min-w-0 flex-1 before:absolute before:inset-0", onUbah && "cursor-pointer")}>
        <span className="block m-xs font-medium text-slate-800">{baris.nama}</span>
        <span className="block truncate m-mini text-slate-600">{[baris.kode, baris.keterangan].filter(Boolean).join(" · ")}</span>
      </label>
    </li>
  );
}
