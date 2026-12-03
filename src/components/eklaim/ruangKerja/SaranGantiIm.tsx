"use client";

// Saran pengganti kode IM yang tidak berlaku di INA-CBG (E2101) — tampil di dalam baris koding INA-CBG yang
// ditandai. Mencari kode INA-CBG berawalan sama (mis. K35.80 → K35.8) lewat C-A19 sistem inacbg, lalu
// menawarkan tombol "Ganti dengan …" + pencarian bebas ("Cari kode lain").
// • setState hanya di callback async (bukan badan efek); hasil dikunci per kata cari.
// • Diagnosa yang sudah ada di daftar tidak bisa dipilih (aria-disabled + keterangan "sudah ada").
// • Mengganti mempertahankan posisi & jumlah baris; kode iDRG asal tetap tercatat sebagai sumber.
// Komponen shadcn: Button · Spinner + CariKode (Popover · Command).

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cariReferensiKode } from "@/lib/api/eklaim/klaim";
import type { ReferensiKodeDTO } from "@/lib/schemas/eklaim/klaim";
import { pesanGalat } from "../shared/klaimUi";
import CariKode from "./CariKode";
import { awalanPadanan, type BarisKode } from "./kodingDraft";

type Hasil = { q: string; items: ReferensiKodeDTO[]; galat: string | null };

const MAKS_SARAN = 3;

export default function SaranGantiIm({
  id,
  baris,
  daftar,
  nonaktif,
  onGanti,
}: {
  id: string;
  /** Baris IM yang perlu diganti. */
  baris: BarisKode;
  /** Baris lain sejenis (tanpa baris ini) — untuk menandai diagnosa yang sudah ada. */
  daftar: BarisKode[];
  nonaktif: boolean;
  onGanti: (r: ReferensiKodeDTO) => void;
}) {
  const q = awalanPadanan(baris.kode);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const memuat = hasil?.q !== q;
  const saran = hasil?.q === q ? hasil.items.slice(0, MAKS_SARAN) : [];
  const galat = hasil?.q === q ? hasil.galat : null;

  useEffect(() => {
    if (q.length < 2) return;
    const ac = new AbortController();
    cariReferensiKode({ sistem: "inacbg", jenis: baris.jenis, q }, ac.signal).then(
      (items) => !ac.signal.aborted && setHasil({ q, items, galat: null }),
      (e: unknown) => !ac.signal.aborted && setHasil({ q, items: [], galat: pesanGalat(e) }),
    );
    return () => ac.abort();
  }, [q, baris.jenis]);

  const sudahAda = (kode: string) => baris.jenis === "dx" && daftar.some((b) => b.kode === kode);

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md bg-white/80 px-2 py-1.5 ring-1 ring-rose-100">
      <span className="text-[11px] font-medium text-rose-900">Ganti dengan:</span>
      {q.length >= 2 && memuat ? (
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Spinner aria-hidden="true" className="size-3" />
          Mencari padanan {q}…
        </span>
      ) : galat ? (
        <span className="text-[11px] text-rose-800">Saran gagal dimuat: {galat}</span>
      ) : saran.length === 0 ? (
        <span className="text-[11px] text-muted-foreground">Tak ada padanan berawalan {q} — cari manual.</span>
      ) : (
        saran.map((r) => {
          const ada = sudahAda(r.kode);
          return (
            <Button
              key={r.kode}
              type="button"
              variant="outline"
              size="xs"
              title={r.deskripsi}
              onClick={() => !nonaktif && !ada && onGanti(r)}
              aria-disabled={nonaktif || ada || undefined}
              className="max-w-full border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            >
              <ArrowRight aria-hidden="true" />
              <span className="font-semibold tabular-nums">{r.kode}</span>
              <span className="max-w-40 truncate font-normal">{r.deskripsi}</span>
              <span className="sr-only">
                {ada ? " — sudah ada di diagnosa" : ` — ganti ${baris.kode}`}
              </span>
            </Button>
          );
        })
      )}
      <CariKode
        id={id}
        sistem="inacbg"
        jenis={baris.jenis}
        daftar={daftar}
        sumberKlinis={baris.sumberKlinis ?? baris.kode}
        nonaktif={nonaktif}
        pemicu="Cari kode lain"
        onPilih={(r) => onGanti(r)}
      />
    </div>
  );
}
