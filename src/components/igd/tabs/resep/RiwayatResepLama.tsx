import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Clock, Copy, Pill, Stethoscope } from "lucide-react";
import { KATEGORI_BADGE } from "@/components/shared/resep/resepShared";
import { cn } from "@/lib/utils";
import type { RiwayatResep, RiwayatResepItem, StatusRiwayat } from "./riwayatResepMock";

const STATUS_RIWAYAT: Record<StatusRiwayat, string> = {
  Selesai: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  Diproses: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  Dikembalikan: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
};

export function RiwayatResepLama({
  riwayat,
  onCopy,
  onCopyAll,
  copiedIds,
}: {
  riwayat: RiwayatResep[];
  onCopy: (item: RiwayatResepItem) => void;
  onCopyAll: (items: RiwayatResepItem[]) => void;
  copiedIds: Set<string>;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(
    new Set([riwayat[0]?.id]),
  );

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  if (riwayat.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
        <Clock size={13} className="text-slate-400" />
        <p className="text-xs font-semibold text-slate-700">
          Riwayat Order Obat
        </p>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
          {riwayat.length} resep
        </span>
      </div>

      <div className="divide-y divide-slate-50">
        {riwayat.map((r) => {
          const open = expanded.has(r.id);
          const allCopied = r.items.every((it) => copiedIds.has(it.id));
          const someCopied =
            !allCopied && r.items.some((it) => copiedIds.has(it.id));
          const uncoppied = r.items.filter((it) => !copiedIds.has(it.id));
          return (
            <div key={r.id}>
              <div className="flex items-center gap-2 px-4 py-2.5 transition hover:bg-slate-50">
                <button
                  type="button"
                  onClick={() => toggle(r.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="shrink-0 text-slate-400">
                    {open ? (
                      <ChevronDown size={13} />
                    ) : (
                      <ChevronRight size={13} />
                    )}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-xs font-semibold text-slate-700">
                      {r.tanggal}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {r.noResep}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Stethoscope size={10} />
                      {r.dokter}
                    </span>
                    <span className="text-[11px] text-slate-400">{r.unit}</span>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">
                    {r.items.length} obat
                  </span>
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[10px] font-medium",
                      STATUS_RIWAYAT[r.status],
                    )}
                  >
                    {r.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => !allCopied && onCopyAll(uncoppied)}
                    disabled={allCopied}
                    className={cn(
                      "flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition",
                      allCopied
                        ? "cursor-default bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200"
                        : someCopied
                          ? "border border-indigo-300 bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
                          : "border border-slate-200 text-slate-500 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600",
                    )}
                  >
                    {allCopied ? (
                      <>
                        <Check size={10} /> Semua Disalin
                      </>
                    ) : someCopied ? (
                      <>
                        <Copy size={10} /> Salin Sisanya ({uncoppied.length})
                      </>
                    ) : (
                      <>
                        <Copy size={10} /> Salin Semua ({r.items.length})
                      </>
                    )}
                  </button>
                </div>
              </div>

              {open && (
                <div className="border-t border-slate-50 bg-slate-50/40 px-4 pb-3 pt-2">
                  <div className="flex flex-col gap-2">
                    {r.items.map((item) => {
                      const alreadyCopied = copiedIds.has(item.id);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-50 text-indigo-400">
                            <Pill size={11} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-xs font-semibold text-slate-800">
                                {item.namaObat}
                              </p>
                              <span
                                className={cn(
                                  "rounded px-1.5 py-0.5 text-[10px] font-medium",
                                  KATEGORI_BADGE[item.kategori],
                                )}
                              >
                                {item.kategori}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {item.dosis}
                              <span className="mx-1 text-slate-300">·</span>
                              <span className="font-semibold text-indigo-600">
                                {item.signa}
                              </span>
                              <span className="mx-1 text-slate-300">·</span>
                              {item.aturanPakai}
                              <span className="mx-1 text-slate-300">·</span>
                              {item.rute}
                              <span className="mx-1 text-slate-300">·</span>
                              <span className="font-medium text-slate-600">
                                ×{item.jumlah}
                              </span>
                              {item.keterangan && (
                                <span className="ml-1 italic text-slate-400">
                                  ({item.keterangan})
                                </span>
                              )}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => !alreadyCopied && onCopy(item)}
                            disabled={alreadyCopied}
                            className={cn(
                              "flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition",
                              alreadyCopied
                                ? "cursor-default bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200"
                                : "border border-slate-200 text-slate-500 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600",
                            )}
                          >
                            {alreadyCopied ? (
                              <>
                                <Check size={10} /> Disalin
                              </>
                            ) : (
                              <>
                                <Copy size={10} /> Salin ke Resep
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
