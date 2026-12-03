"use client";

// Saran koding dari rekam medis episode (C-D07) — diagnosa & prosedur klinis (ICD WHO) yang ditulis DPJP/PPA.
// Koder TIDAK mengubah data klinis; ia memilih padanan kode IM (ICD-10-IM / ICD-9-CM-IM) untuk iDRG.
// • Baris sudah dikoding → tanda emerald (teks, bukan warna saja); belum → "Tambah" (padanan IM ada) atau
//   "Cari kode IM" (padanan tak pasti, mis. S72.0 → S72.00/S72.01) yang membuka pencarian berisi kode WHO.
// • Diagnosa belum pasti (Dicurigai/Diferensial) diberi peringatan — pastikan dengan DPJP sebelum dikoding;
//   "Tambahkan semua" hanya mengambil yang pasti & punya padanan.
// • Asal IGD pra-admisi ditandai (satu SEP untuk episode IGD → rawat inap).
// • Sumber server: padanan IM dicari sesudah tampil (usePadananIm) — baris menunjukkan "Mencari padanan IM…"
//   (teks tampak, bukan pengumuman), gagal → keterangan + "Coba lagi" di kepala bagian.
// Komponen shadcn: Button · Spinner · Badge (BadgeNada).

import { useId } from "react";
import { CheckCircle2, ListPlus, Plus, RefreshCw, Search, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { DiagnosaKlinisDTO, KlinisKlaimDTO, PadananImDTO, ProsedurKlinisDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka, waktu } from "../shared/klaimLabel";
import { BadgeNada } from "../shared/klaimUi";
import type { DraftKoding, JenisKode } from "./kodingDraft";
import { kunciPadanan, type StatusPadanan } from "./usePadananIm";

export interface TambahKlinis {
  jenis: JenisKode;
  padanan: PadananImDTO;
  sumberKlinis: string;
  jumlah: number;
}

const TIPE_NADA: Record<DiagnosaKlinisDTO["tipe"], "teal" | "slate" | "sky" | "amber"> = {
  Utama: "teal",
  Sekunder: "slate",
  Komorbid: "sky",
  Komplikasi: "amber",
};

const UNIT: Record<DiagnosaKlinisDTO["unit"], string> = { IGD: "IGD", RawatJalan: "Rawat jalan", RawatInap: "Rawat inap" };

type Item = { jenis: "dx"; d: DiagnosaKlinisDTO } | { jenis: "px"; d: ProsedurKlinisDTO };

export function sudahDikoding(draft: DraftKoding, jenis: JenisKode, kode: string, padanan: PadananImDTO | null): boolean {
  return draft[jenis].some((b) => b.sumberKlinis === kode || (padanan !== null && b.kode === padanan.kode));
}

/** Saran yang bisa ditambah sekaligus: belum dikoding, punya padanan IM, diagnosa berstatus pasti. */
export function saranSiapTambah(klinis: KlinisKlaimDTO, draft: DraftKoding): TambahKlinis[] {
  const dx = klinis.diagnosa
    .filter((d) => d.padananIm && d.status === "Pasti" && !sudahDikoding(draft, "dx", d.kode, d.padananIm))
    .map((d): TambahKlinis => ({ jenis: "dx", padanan: d.padananIm!, sumberKlinis: d.kode, jumlah: 1 }));
  const px = klinis.prosedur
    .filter((p) => p.padananIm && !sudahDikoding(draft, "px", p.kode, p.padananIm))
    .map((p): TambahKlinis => ({ jenis: "px", padanan: p.padananIm!, sumberKlinis: p.kode, jumlah: p.jumlah }));
  // Kode IM kembar (dua kode WHO → satu IM) cukup sekali.
  return [...dx, ...px].filter((t, i, all) => all.findIndex((x) => x.jenis === t.jenis && x.padanan.kode === t.padanan.kode) === i);
}

function Baris({
  item,
  sudah,
  bolehUbah,
  status,
  onTambah,
  onCari,
}: {
  item: Item;
  sudah: boolean;
  bolehUbah: boolean;
  status: StatusPadanan | undefined;
  onTambah: (t: TambahKlinis) => void;
  onCari: (jenis: JenisKode, kodeWho: string) => void;
}) {
  const { d } = item;
  const belumPasti = item.jenis === "dx" && item.d.status !== "Pasti";
  const p = d.padananIm;
  const beda = p !== null && p.kode !== d.kode;
  const jumlah = item.jenis === "px" ? item.d.jumlah : 1;

  return (
    <li
      className={cn(
        "flex flex-wrap items-start gap-x-2.5 gap-y-1.5 rounded-lg px-2.5 py-2 transition-colors",
        sudah ? "bg-emerald-50/50" : "bg-white ring-1 ring-slate-200/80",
      )}
    >
      <span className="flex min-w-0 flex-1 basis-44 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-1.5">
          {item.jenis === "dx" && <BadgeNada tone={TIPE_NADA[item.d.tipe]}>{item.d.tipe}</BadgeNada>}
          {belumPasti && item.jenis === "dx" && <BadgeNada tone="amber">{item.d.status}</BadgeNada>}
          {d.unit === "IGD" && <BadgeNada tone="slate">IGD pra-admisi</BadgeNada>}
          {jumlah > 1 && <span className="text-[11px] font-medium tabular-nums">{jumlah}×</span>}
        </span>
        <span className="flex min-w-0 items-baseline gap-2 text-xs">
          <span className="shrink-0 font-semibold tabular-nums">{d.kode}</span>
          <span className="min-w-0">{d.nama}</span>
        </span>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {d.penulis} · <time dateTime={d.at}>{waktu(d.at)}</time>
        </span>
        {p ? (
          beda && (
            <span className="text-[11px] text-teal-900 tabular-nums">
              Padanan IM <span className="font-semibold">{p.kode}</span> · {p.deskripsi}
            </span>
          )
        ) : sudah ? null : status === "memuat" ? (
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Spinner aria-hidden="true" className="size-3 text-teal-600 motion-reduce:animate-none" />
            Mencari padanan IM…
          </span>
        ) : status === "galat" ? (
          <span className="text-[11px] text-rose-800">Padanan IM belum bisa dicek — coba lagi, atau cari kodenya sendiri</span>
        ) : (
          bolehUbah && <span className="text-[11px] text-amber-800">Butuh subkode IM — pilih kode yang tepat dari pencarian</span>
        )}
        {belumPasti && !sudah && (
          <span className="text-[11px] text-amber-800">Diagnosa belum pasti — pastikan dengan DPJP sebelum dikoding</span>
        )}
      </span>

      <span className="ml-auto flex shrink-0 items-center pt-0.5">
        {sudah ? (
          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-800">
            <CheckCircle2 aria-hidden="true" className="size-3.5" />
            Dikoding
          </span>
        ) : !bolehUbah ? (
          <span className="text-[11px] text-muted-foreground">Belum dikoding</span>
        ) : p ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onTambah({ jenis: item.jenis, padanan: p, sumberKlinis: d.kode, jumlah })}
            className="bg-white text-teal-800 hover:bg-teal-50 hover:text-teal-900"
          >
            <Plus aria-hidden="true" />
            Tambah
            <span className="sr-only">
              {" "}
              {p.kode} ke {item.jenis === "dx" ? "diagnosa" : "prosedur"} iDRG
            </span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onCari(item.jenis, d.kode)}
            className="bg-white text-amber-900 hover:bg-amber-50"
          >
            <Search aria-hidden="true" />
            Cari kode IM<span className="sr-only"> untuk {d.kode}</span>
          </Button>
        )}
      </span>
    </li>
  );
}

export default function SaranKlinis({
  klinis,
  draft,
  bolehUbah,
  statusPadanan,
  onUlangPadanan,
  onTambah,
  onTambahSemua,
  onCari,
}: {
  klinis: KlinisKlaimDTO;
  draft: DraftKoding;
  bolehUbah: boolean;
  /** Status pencarian padanan IM per kunciPadanan (sumber server). */
  statusPadanan?: ReadonlyMap<string, StatusPadanan>;
  onUlangPadanan?: () => void;
  onTambah: (t: TambahKlinis) => void;
  onTambahSemua: (daftar: TambahKlinis[]) => void;
  onCari: (jenis: JenisKode, kodeWho: string) => void;
}) {
  const id = useId();
  const items: Item[] = [
    ...klinis.diagnosa.map((d): Item => ({ jenis: "dx", d })),
    ...klinis.prosedur.map((d): Item => ({ jenis: "px", d })),
  ];
  const sudah = (it: Item) => sudahDikoding(draft, it.jenis, it.d.kode, it.d.padananIm);
  const nSudah = items.filter(sudah).length;
  const siap = saranSiapTambah(klinis, draft);
  const statusDari = (it: Item) => statusPadanan?.get(kunciPadanan(it.jenis, it.d.kode));
  const nStatus = (s: StatusPadanan) => items.filter((it) => !sudah(it) && statusDari(it) === s).length;
  const nMemuat = nStatus("memuat");
  const nGalat = nStatus("galat");

  const kelompok = (jenis: JenisKode, judul: string) => {
    const daftar = items.filter((it) => it.jenis === jenis);
    return (
      <section aria-labelledby={`${id}-${jenis}`} className="flex flex-col gap-1.5">
        <h4 id={`${id}-${jenis}`} className="text-[11px] font-medium text-muted-foreground">
          {judul} <span className="tabular-nums">· {angka(daftar.length)}</span>
        </h4>
        {daftar.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">Tidak ada {jenis === "dx" ? "diagnosa" : "prosedur"} tercatat di RME.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {daftar.map((it) => (
              <Baris key={it.d.id} item={it} sudah={sudah(it)} bolehUbah={bolehUbah} status={statusDari(it)} onTambah={onTambah} onCari={onCari} />
            ))}
          </ul>
        )}
      </section>
    );
  };

  return (
    <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
          <Stethoscope className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <h3 id={`${id}-judul`} className="text-xs font-semibold">
            Rekam medis episode
          </h3>
          <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground tabular-nums">
            {items.length === 0 ? "Belum ada diagnosa/prosedur tercatat" : `${angka(nSudah)} dari ${angka(items.length)} sudah dikoding`}
            {nMemuat > 0 && (
              <span className="flex items-center gap-1 text-teal-800">
                <span aria-hidden="true">·</span>
                <Spinner aria-hidden="true" className="size-3 motion-reduce:animate-none" />
                mencari padanan IM {angka(nMemuat)} kode
              </span>
            )}
          </p>
        </div>
        {nGalat > 0 && onUlangPadanan && (
          <Button type="button" variant="outline" size="xs" onClick={onUlangPadanan} className="bg-white text-rose-900 hover:bg-rose-50">
            <RefreshCw aria-hidden="true" />
            Coba lagi <span className="tabular-nums">({angka(nGalat)})</span>
            <span className="sr-only"> mencari padanan IM</span>
          </Button>
        )}
        {bolehUbah && siap.length > 0 && (
          <Button type="button" variant="secondary" size="xs" onClick={() => onTambahSemua(siap)} className="bg-teal-50 text-teal-900 hover:bg-teal-100">
            <ListPlus aria-hidden="true" />
            Tambahkan semua <span className="tabular-nums">({angka(siap.length)})</span>
          </Button>
        )}
      </div>

      {items.length > 0 && (
        <span aria-hidden="true" className="flex h-1 overflow-hidden rounded-full bg-slate-100">
          <span
            className="rounded-full bg-emerald-500 transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${(nSudah / items.length) * 100}%` }}
          />
        </span>
      )}

      {kelompok("dx", "Diagnosa (ICD-10 WHO)")}
      {kelompok("px", "Prosedur (ICD-9-CM)")}

      <p className="text-[11px] text-muted-foreground">
        Diagnosa klinis ditulis DPJP dan dikirim ke SATUSEHAT apa adanya — koder hanya memilih kode IM untuk klaim.
      </p>
    </section>
  );
}
