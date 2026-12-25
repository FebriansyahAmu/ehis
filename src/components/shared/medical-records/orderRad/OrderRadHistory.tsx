import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, Clock, Eye, Printer, Radiation, Stethoscope, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MODALITAS_COLOR, MODALITAS_ICON, ModalitasChip, STATUS_ORDER_BADGE, type RiwayatOrder } from "./orderRadShared";

interface HasilModalProps {
  order: RiwayatOrder;
  onClose: () => void;
}

function HasilModal({ order, onClose }: HasilModalProps) {
  const hasil = order.hasil ?? [];

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <Radiation size={13} />
              </span>
              <p className="text-sm font-semibold text-slate-800">Hasil Pemeriksaan Radiologi</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-9 text-[11px] text-slate-400">
              <span className="font-mono">{order.noOrder}</span>
              <span>·</span>
              <span>{order.tanggal} {order.jam}</span>
              <span>·</span>
              <span className="flex items-center gap-1"><Stethoscope size={10} />{order.dokter}</span>
              <span>·</span>
              <span>{order.unit}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <Printer size={12} /> Cetak
            </button>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 transition hover:bg-slate-50 hover:text-slate-600"
              aria-label="Tutup"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {hasil.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-10">Hasil belum tersedia.</p>
          ) : (
            <div className="flex flex-col gap-5">
              {hasil.map((h, i) => {
                const color = MODALITAS_COLOR[h.modalitas];
                const Icon  = MODALITAS_ICON[h.modalitas];
                return (
                  <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden">
                    <div className="flex items-center gap-2 border-b border-slate-100 bg-white px-4 py-2.5">
                      <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md ring-1", color.bg, color.ring)}>
                        <Icon size={11} className={color.icon} />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1", color.bg, color.text, color.ring)}>
                          {h.modalitas}
                        </span>
                        {h.proyeksi && (
                          <span className="text-[11px] text-slate-500">Proyeksi: {h.proyeksi}</span>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[11px] font-semibold text-slate-600">{h.radiolog}</p>
                        <p className="text-[10px] text-slate-400">{h.tanggalBaca}</p>
                      </div>
                    </div>

                    <div className="px-4 pt-3 pb-2">
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">Temuan / Deskripsi</p>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{h.temuan}</p>
                    </div>

                    <div className="mx-4 mb-3 rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 py-2.5">
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-indigo-500">Kesan / Kesimpulan</p>
                      <p className="text-xs font-medium leading-relaxed text-indigo-800">{h.kesan}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
          <p className="text-[11px] text-slate-400">{hasil.length} pemeriksaan dibaca</p>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RiwayatRadSection({ riwayat }: { riwayat: RiwayatOrder[] }) {
  const [expanded, setExpanded]     = useState<Set<string>>(new Set([riwayat[0]?.id]));
  const [modalOrder, setModalOrder] = useState<RiwayatOrder | null>(null);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  if (riwayat.length === 0) return null;

  return (
    <>
      {modalOrder && <HasilModal order={modalOrder} onClose={() => setModalOrder(null)} />}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
          <Clock size={13} className="text-slate-400" />
          <p className="text-xs font-semibold text-slate-700">Riwayat Pemeriksaan Radiologi</p>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
            {riwayat.length} order
          </span>
        </div>

        <div className="divide-y divide-slate-50">
          {riwayat.map((r) => {
            const open = expanded.has(r.id);
            return (
              <div key={r.id}>
                <div className="flex items-center gap-2 px-4 py-2.5 transition hover:bg-slate-50">
                  <button
                    type="button"
                    onClick={() => toggle(r.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span className="shrink-0 text-slate-400">
                      {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-xs font-semibold text-slate-700">{r.tanggal}</span>
                      <span className="text-[11px] text-slate-400">{r.jam}</span>
                      <span className="font-mono text-[11px] text-slate-400">{r.noOrder}</span>
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Stethoscope size={10} /> {r.dokter}
                      </span>
                      <span className="text-[11px] text-slate-400">{r.unit}</span>
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">{r.items.length} tindakan</span>
                    <span className={cn("rounded-md px-2 py-0.5 text-[10px] font-medium", STATUS_ORDER_BADGE[r.status])}>
                      {r.status}
                    </span>
                    {r.status === "Selesai" && r.hasil && (
                      <button
                        type="button"
                        onClick={() => setModalOrder(r)}
                        className="flex items-center gap-1 rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-100"
                      >
                        <Eye size={10} /> Lihat Hasil
                      </button>
                    )}
                  </div>
                </div>

                {open && (
                  <div className="border-t border-slate-50 bg-slate-50/40 px-4 pb-3 pt-2">
                    <div className="flex flex-col gap-1.5">
                      {r.items.map((item) => {
                        const color = MODALITAS_COLOR[item.modalitas];
                        const Icon  = MODALITAS_ICON[item.modalitas];
                        return (
                          <div
                            key={item.id}
                            className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2"
                          >
                            <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md ring-1", color.bg, color.ring)}>
                              <Icon size={11} className={color.icon} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-slate-800">{item.nama}</p>
                              <p className="text-[10px] text-slate-400">{item.kode}</p>
                            </div>
                            <ModalitasChip modalitas={item.modalitas} />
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
    </>
  );
}
