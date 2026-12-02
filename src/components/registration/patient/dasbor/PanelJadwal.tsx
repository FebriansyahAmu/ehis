"use client";

// Panel Jadwal kontrol — pasien DB: surat kontrol dari GET /patients/:id/jadwal-kontrol (dibuat di
// rekam medis: Pasien Pulang rawat inap / Surat Kontrol rawat jalan); pasien demo: jadwal di
// riwayat contoh. Mendatang (hari ini disorot) di atas, sebelumnya di bawah (ringkas, bisa dibuka).
// Tidak ada "Tambah jadwal" di sini — form lama tidak pernah menyimpan apa pun.

import { useState } from "react";
import { CalendarClock, ChevronDown, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";

export type StatusJadwal = "hariIni" | "mendatang" | "lewat" | "selesai" | "batal" | "tidakHadir";

export interface ItemJadwal {
  key: string;
  /** Tanggal tampil (mis. "12 Mar 2026"). */
  tanggal: string;
  jam?: string;
  poli: string;
  dokter: string;
  noSurat?: string | null;
  noSep?: string;
  catatan?: string;
  status: StatusJadwal;
}

const STATUS: Record<StatusJadwal, { label: string; tone: BadgeTone }> = {
  hariIni: { label: "Hari ini", tone: "emerald" },
  mendatang: { label: "Mendatang", tone: "sky" },
  lewat: { label: "Sudah lewat", tone: "slate" },
  selesai: { label: "Selesai", tone: "emerald" },
  batal: { label: "Batal", tone: "slate" },
  tidakHadir: { label: "Tidak hadir", tone: "rose" },
};

const mendatang = (s: StatusJadwal) => s === "hariIni" || s === "mendatang";

function Baris({ j }: { j: ItemJadwal }) {
  const st = STATUS[j.status];
  return (
    <li
      className={cn(
        "flex flex-col gap-1.5 rounded-lg p-2.5 ring-1 ring-inset @lg:flex-row @lg:items-start @lg:gap-3",
        j.status === "hariIni" ? "bg-emerald-50/60 ring-emerald-200" : mendatang(j.status) ? "bg-white ring-sky-200" : "bg-white ring-slate-200/80",
      )}
    >
      <div className="flex shrink-0 items-center gap-2 @lg:w-36 @lg:flex-col @lg:items-start @lg:gap-1">
        <span className="text-xs font-semibold text-slate-900 tabular-nums">
          {j.tanggal}
          {j.jam && <span className="font-normal text-slate-600"> · {j.jam}</span>}
        </span>
        <BadgeNada tone={st.tone} titik>{st.label}</BadgeNada>
      </div>
      <div className="min-w-0 flex-1 text-xs">
        <p className="font-medium text-slate-900">{j.poli || "—"}</p>
        <p className="text-slate-600">{j.dokter || "Dokter belum tercatat"}</p>
        {(j.noSurat || j.noSep) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
            {j.noSurat && (
              <span className="inline-flex items-center gap-0.5">
                No. surat {j.noSurat}
                <CopyValueButton value={j.noSurat} label="No. surat kontrol" />
              </span>
            )}
            {j.noSep && <span>SEP {j.noSep}</span>}
          </p>
        )}
        {j.catatan && <p className="mt-1 text-[11px] text-slate-600">{j.catatan}</p>}
      </div>
    </li>
  );
}

export function PanelJadwal({
  items, memuat, galat, onUlang, demo,
}: {
  items: readonly ItemJadwal[];
  memuat: boolean;
  galat: string | null;
  onUlang: () => void;
  demo: boolean;
}) {
  const [lamaBuka, setLamaBuka] = useState(false);
  const atas = items.filter((j) => mendatang(j.status));
  const lama = items.filter((j) => !mendatang(j.status));

  const catatan = (
    <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
      <Info aria-hidden="true" className="mt-px size-3 shrink-0" />
      Jadwal kontrol dibuat dari rekam medis — Pasien Pulang (rawat inap) atau Surat Kontrol (rawat jalan).
      {demo && " Pasien demo memakai data contoh."}
    </p>
  );

  if (memuat) {
    return (
      <div aria-busy="true" aria-label="Memuat jadwal kontrol" className="flex flex-col gap-2">
        <Skeleton className="h-16 rounded-lg" />
        <Skeleton className="h-16 rounded-lg" />
      </div>
    );
  }
  if (galat) return <GalatSederhana judul="Jadwal kontrol gagal dimuat" pesan={galat} onUlang={onUlang} />;
  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        <KosongData ikon={CalendarClock} judul="Belum ada jadwal kontrol" deskripsi="Surat kontrol pasien akan tampil di sini." />
        {catatan}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {catatan}
      <section aria-label="Jadwal mendatang" className="flex flex-col gap-1.5">
        <h3 className="text-[11px] font-medium text-slate-600">Mendatang ({atas.length})</h3>
        {atas.length ? (
          <ul className="flex flex-col gap-1.5">{atas.map((j) => <Baris key={j.key} j={j} />)}</ul>
        ) : (
          <p className="text-xs text-muted-foreground">Tidak ada jadwal yang akan datang.</p>
        )}
      </section>
      {lama.length > 0 && (
        <section aria-label="Jadwal sebelumnya" className="flex flex-col gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-expanded={lamaBuka}
            onClick={() => setLamaBuka((v) => !v)}
            className={cn(SENTUH, "w-fit px-1 text-slate-700")}
          >
            <ChevronDown aria-hidden="true" className={cn("transition-transform motion-reduce:transition-none", lamaBuka && "rotate-180")} />
            Sebelumnya ({lama.length})
          </Button>
          {lamaBuka && <ul className="flex flex-col gap-1.5">{lama.map((j) => <Baris key={j.key} j={j} />)}</ul>}
        </section>
      )}
    </div>
  );
}
