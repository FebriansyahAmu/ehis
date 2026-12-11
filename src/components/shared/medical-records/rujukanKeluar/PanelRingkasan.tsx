"use client";

// Kolom kanan (lengket): pratinjau surat yang akan terbit, kelengkapan isian (bisa diklik → fokus ke
// isian), payload V-Claim `Rujukan/2.0/insert` (JKN) yang bisa dibuka & disalin, tombol Terbitkan.
// Tombol terbit tetap aktif saat isian belum lengkap — klik menampilkan galat & memfokuskan isian
// pertama yang perlu diperbaiki (bukan tombol mati tanpa penjelasan).

import { useState } from "react";
import { ArrowRight, Braces, Check, ChevronDown, Circle, Copy, Loader2, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { RujukanKonteksDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { cn } from "@/lib/ui/utils";
import {
  JNS_PELAYANAN, MASA_BERLAKU_HARI, TIPE_RUJUKAN, fmtTgl, payloadVclaim, tambahHari,
  type FieldRujukan, type IsianRujukan,
} from "./rujukanKeluarShared";

const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2";

const LABEL_FIELD: Record<FieldRujukan, string> = {
  jnsPelayanan: "Jenis pelayanan",
  tujuan: "Faskes tujuan",
  poli: "Poli tujuan",
  tglRujukan: "Tanggal rujukan",
  tglRencana: "Rencana kunjungan",
  diagKode: "Diagnosa rujukan",
};

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 text-[11px]">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 font-medium text-slate-800">{children}</dd>
    </div>
  );
}

export function PanelRingkasan({
  konteks, isian, galatSemua, onFokus, onTerbit, menerbitkan, terkunci,
}: {
  konteks: RujukanKonteksDTO;
  isian: IsianRujukan;
  /** Semua galat saat ini (untuk daftar kelengkapan), terlepas dari sudah disentuh atau belum. */
  galatSemua: Partial<Record<FieldRujukan, string>>;
  onFokus: (f: FieldRujukan) => void;
  onTerbit: () => void;
  menerbitkan: boolean;
  terkunci?: boolean;
}) {
  const jkn = konteks.jenis === "jkn";
  const prb = isian.tipeRujukan === "2";
  const [tersalin, setTersalin] = useState(false);
  const payload = payloadVclaim(isian, konteks);
  const json = JSON.stringify(payload, null, 2);
  const diag = konteks.diagnosa.find((d) => d.kode === isian.diagKode);
  const tipe = TIPE_RUJUKAN.find((t) => t.v === isian.tipeRujukan)?.label;
  const pelayanan = JNS_PELAYANAN.find((p) => p.v === isian.jnsPelayanan)?.label;
  const daftar = (Object.keys(LABEL_FIELD) as FieldRujukan[]).filter((f) => !(prb && f === "poli") && !(f === "poli" && !jkn));
  const kurang = daftar.filter((f) => galatSemua[f]).length;

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 1500);
    } catch {
      /* clipboard ditolak browser — abaikan */
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-3 @4xl:sticky @4xl:top-3">
      <Card className="gap-3 py-3">
        <CardHeader className="px-4">
          <CardTitle className="text-xs font-semibold text-slate-800">Surat yang akan terbit</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-4">
          <div className="rounded-md bg-slate-50 p-2.5 ring-1 ring-slate-200">
            <p className="flex items-center gap-1 text-[10.5px] font-medium text-slate-500">
              <ArrowRight aria-hidden className="size-3" /> Dirujuk ke
            </p>
            <p className="mt-0.5 truncate text-[12.5px] font-semibold text-slate-900">{isian.tujuan?.nama || "Faskes belum dipilih"}</p>
            <p className="text-[11px] text-slate-600">
              {pelayanan}
              {!prb && isian.poli?.nama ? ` · ${isian.poli.nama}` : ""}
            </p>
          </div>
          <dl className="flex flex-col gap-1">
            <Baris label="Tipe">{tipe}</Baris>
            <Baris label="Diagnosa">{diag ? <><span className="tabular-nums">{diag.kode}</span> · {diag.nama}</> : "—"}</Baris>
            <Baris label="Tgl rujukan">{fmtTgl(isian.tglRujukan)}</Baris>
            <Baris label="Rencana">{fmtTgl(isian.tglRencana)}</Baris>
            <Baris label="Berlaku s.d.">{isian.tglRujukan ? fmtTgl(tambahHari(isian.tglRujukan, MASA_BERLAKU_HARI)) : "—"}</Baris>
            <Baris label="Dokter perujuk">{konteks.dokterPerujuk || "—"}</Baris>
            {jkn && <Baris label="No. SEP"><span className="tabular-nums">{konteks.sep?.noSep}</span></Baris>}
          </dl>
        </CardContent>
      </Card>

      <Card className="gap-2 py-3">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center justify-between text-xs font-semibold text-slate-800">
            Kelengkapan
            <span className={cn("text-[10.5px] font-medium tabular-nums", kurang ? "text-amber-700" : "text-emerald-700")}>
              {kurang ? `${kurang} belum siap` : "Siap terbit"}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2">
          <ul className="flex flex-col">
            {daftar.map((f) => {
              const g = galatSemua[f];
              return (
                <li key={f}>
                  <button
                    type="button"
                    onClick={() => onFokus(f)}
                    className="flex w-full items-start gap-2 rounded-md px-2 py-1 text-left text-[11px] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    {g ? (
                      <Circle aria-label="Belum" className="mt-px size-3 shrink-0 text-amber-500" />
                    ) : (
                      <Check aria-label="Lengkap" className="mt-px size-3 shrink-0 text-emerald-600" strokeWidth={3} />
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className={g ? "text-slate-700" : "text-slate-500"}>{LABEL_FIELD[f]}</span>
                      {g && <span className="text-[10.5px] text-slate-500">{g}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {jkn && (
        <Collapsible className="rounded-xl border bg-white shadow-sm">
          <div className="flex items-center justify-between gap-2 px-4 py-2">
            <CollapsibleTrigger className="group flex min-w-0 items-center gap-1.5 rounded-sm text-xs font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
              <Braces aria-hidden className="size-3.5 text-sky-700" />
              Payload V-Claim
              <ChevronDown aria-hidden className="size-3.5 text-slate-400 transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <Button type="button" variant="ghost" size="xs" onClick={salin} className={cn("h-5 px-1.5 text-[10.5px]", SENTUH)}>
              {tersalin ? <Check aria-hidden /> : <Copy aria-hidden />}
              {tersalin ? "Tersalin" : "Salin"}
            </Button>
          </div>
          <CollapsibleContent>
            <p className="px-4 pb-1 text-[10.5px] text-slate-500">
              POST <span className="font-medium text-slate-700">Rujukan/2.0/insert</span> — disusun ulang & dikirim oleh server.
            </p>
            <pre className="mx-3 mb-3 max-h-72 overflow-auto rounded-md bg-slate-900 p-3 text-[10.5px] leading-relaxed text-slate-100">{json}</pre>
          </CollapsibleContent>
        </Collapsible>
      )}

      <div className="flex flex-col gap-1.5">
        <Button type="button" size="xs" onClick={onTerbit} disabled={menerbitkan || terkunci} className="h-7 w-full">
          {menerbitkan ? <Loader2 aria-hidden className="animate-spin" /> : <Send aria-hidden />}
          {menerbitkan ? "Menerbitkan…" : jkn ? "Terbitkan via V-Claim" : "Terbitkan surat rujukan"}
        </Button>
        <p className="text-center text-[10.5px] text-slate-500">
          {jkn ? "No. Rujukan diterbitkan BPJS dan berlaku 90 hari." : "Nomor surat diterbitkan sistem RS."}
        </p>
      </div>
    </div>
  );
}
