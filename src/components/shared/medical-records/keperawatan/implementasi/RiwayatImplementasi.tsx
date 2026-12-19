"use client";

// Riwayat implementasi — dikelompokkan per hari → per sesi (satu waktu, satu diagnosa, satu
// perawat). Saring diagnosa & status. Tindakan ditunda/tidak dilakukan disorot beserta alasannya.
// Hapus (salah catat) hanya untuk catatan milik akun login.

import { useMemo, useState } from "react";
import { History, Trash2, UserRound } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LABEL_ALASAN, LABEL_SIFAT } from "@/lib/keperawatan/implementasi/aturanImplementasi";
import type { ImplementasiDTO } from "@/lib/api/keperawatan/implementasi";
import { KATEGORI_UI, SHIFT_UI, STATUS_UI, hariLokal, jamLokal, labelHari } from "./implementasiUi";

type SaringStatus = "semua" | "dilakukan" | "tertunda";

interface Props {
  rows: ImplementasiDTO[];
  memuat: boolean;
  diagnosaOpsi: { id: string; label: string }[];
  onHapus: (r: ImplementasiDTO) => void;
}

interface Sesi { key: string; waktu: string; shift: ImplementasiDTO["shift"]; perawat: string; diagnosa: string; kodeSdki: string; items: ImplementasiDTO[] }

export default function RiwayatImplementasi({ rows, memuat, diagnosaOpsi, onHapus }: Props) {
  const [diagnosa, setDiagnosa] = useState("semua");
  const [status, setStatus] = useState<SaringStatus>("semua");

  const tersaring = useMemo(() => rows.filter((r) =>
    (diagnosa === "semua" || r.asuhanId === diagnosa) &&
    (status === "semua" || (status === "dilakukan" ? r.status === "Dilakukan" : r.status !== "Dilakukan")),
  ), [rows, diagnosa, status]);

  const perHari = useMemo(() => {
    const hari = new Map<string, Map<string, Sesi>>();
    for (const r of tersaring) {
      const h = hariLokal(r.waktu);
      if (!hari.has(h)) hari.set(h, new Map());
      const sesiMap = hari.get(h)!;
      if (!sesiMap.has(r.sesiId)) {
        sesiMap.set(r.sesiId, { key: r.sesiId, waktu: r.waktu, shift: r.shift, perawat: r.perawat, diagnosa: r.diagnosa, kodeSdki: r.kodeSdki, items: [] });
      }
      sesiMap.get(r.sesiId)!.items.push(r);
    }
    return [...hari.entries()].map(([h, m]) => ({ hari: h, sesi: [...m.values()] }));
  }, [tersaring]);

  const nTertunda = rows.filter((r) => r.status !== "Dilakukan").length;

  return (
    <section aria-labelledby="riwayat-impl" className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2.5">
        <History aria-hidden="true" className="size-4 text-slate-500" />
        <h3 id="riwayat-impl" className="text-sm font-semibold text-slate-800">Riwayat implementasi</h3>
        <span className="text-[11px] text-slate-400 tabular-nums">{rows.length}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2">
        <div role="group" aria-label="Saring status" className="flex rounded-md bg-slate-100 p-0.5">
          {([["semua", "Semua"], ["dilakukan", "Dilakukan"], ["tertunda", `Ditunda/tidak${nTertunda ? ` · ${nTertunda}` : ""}`]] as const).map(([v, l]) => (
            <button key={v} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}
              className={cn("rounded px-2 py-0.5 text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-teal-500",
                status === v ? "bg-white text-slate-800 shadow-xs" : "text-slate-500 hover:text-slate-700")}>
              {l}
            </button>
          ))}
        </div>
        {diagnosaOpsi.length > 1 && (
          <Select value={diagnosa} onValueChange={setDiagnosa}>
            <SelectTrigger size="sm" aria-label="Saring diagnosa" className="max-w-56 text-[11px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent data-accent="teal">
              <SelectItem value="semua" className="text-xs">Semua diagnosa</SelectItem>
              {diagnosaOpsi.map((d) => <SelectItem key={d.id} value={d.id} className="text-xs">{d.label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {memuat && rows.length === 0 ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-100" />)}
          </div>
        ) : perHari.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">
            {rows.length === 0 ? "Belum ada implementasi tercatat untuk kunjungan ini." : "Tidak ada catatan yang cocok dengan saringan."}
          </p>
        ) : (
          <ol className="flex flex-col gap-4">
            {perHari.map(({ hari, sesi }) => (
              <li key={hari}>
                <h4 className="sticky top-0 z-10 -mx-1 mb-2 bg-white/95 px-1 py-0.5 text-[11px] font-semibold text-slate-500 backdrop-blur">{labelHari(hari)}</h4>
                <ol className="relative flex flex-col gap-3 border-l border-slate-200 pl-3">
                  {sesi.map((s) => (
                    <li key={s.key} className="relative">
                      <span className="absolute -left-[17px] top-1 size-2 rounded-full bg-teal-500 ring-2 ring-white" aria-hidden="true" />
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                        <time dateTime={s.waktu} className="font-semibold text-slate-800 tabular-nums">{jamLokal(s.waktu)}</time>
                        <span className={cn("rounded-full px-1.5 text-[10px] font-semibold ring-1", SHIFT_UI[s.shift])}>{s.shift}</span>
                        <span className="flex items-center gap-0.5 text-slate-500"><UserRound aria-hidden="true" className="size-3" />{s.perawat}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                        {s.kodeSdki && <span className="font-semibold tabular-nums text-slate-600">{s.kodeSdki} · </span>}{s.diagnosa}
                      </p>
                      <ul className="mt-1.5 flex flex-col gap-1.5">
                        {s.items.map((r) => {
                          const k = KATEGORI_UI[r.kategori];
                          const st = STATUS_UI[r.status];
                          const tertunda = r.status !== "Dilakukan";
                          return (
                            <li key={r.id} className={cn("group rounded-md border px-2 py-1.5",
                              tertunda ? "border-amber-200 bg-amber-50/50" : "border-slate-100 bg-slate-50/60")}>
                              <div className="flex items-start gap-1.5">
                                <span className={cn("mt-1 size-1.5 shrink-0 rounded-full", k.dot)} aria-hidden="true" />
                                <p className="min-w-0 flex-1 text-xs leading-snug text-slate-800">
                                  <span className="sr-only">{k.label}: </span>{r.tindakan}
                                </p>
                                <span className={cn("shrink-0 rounded px-1 text-[10px] font-semibold ring-1", st.chip)}>{st.label}</span>
                                {r.milikSaya && (
                                  <Button type="button" variant="ghost" size="icon-xs" onClick={() => onHapus(r)}
                                    aria-label={`Hapus catatan: ${r.tindakan}`}
                                    className="-my-0.5 text-slate-300 hover:bg-red-50 hover:text-red-600 focus-visible:text-red-600">
                                    <Trash2 aria-hidden="true" />
                                  </Button>
                                )}
                              </div>
                              {r.respon && <p className="mt-1 pl-3 text-[11px] leading-snug text-slate-600"><span className="font-semibold text-slate-500">Respon: </span>{r.respon}</p>}
                              {tertunda && r.alasan && (
                                <p className="mt-1 pl-3 text-[11px] leading-snug text-amber-800">
                                  <span className="font-semibold">Alasan: </span>{LABEL_ALASAN[r.alasan]}{r.alasanCatatan && ` — ${r.alasanCatatan}`}
                                </p>
                              )}
                              {(r.sifat !== "Mandiri" || !r.dariRencana) && (
                                <p className="mt-1 flex flex-wrap gap-1 pl-3">
                                  {r.sifat !== "Mandiri" && (
                                    <span className="rounded bg-teal-50 px-1 text-[10px] font-medium text-teal-700 ring-1 ring-teal-200">
                                      {LABEL_SIFAT[r.sifat]}{r.pemberiInstruksi && ` · ${r.pemberiInstruksi}`}
                                    </span>
                                  )}
                                  {!r.dariRencana && <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-500">Di luar rencana</span>}
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
