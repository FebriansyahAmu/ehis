"use client";

// Ringkasan jam ventilasi invasif kunjungan (aturan sama dengan E-Klaim) + daftar semua catatan, terbaru
// di atas. Tiap catatan: jenis, rentang jam, durasi, siapa mencatat, jejak koreksi; aksi Koreksi / Hapus.

import { History, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RingkasVentilasi } from "@/lib/services/ventilasi";
import type { VentilasiDTO } from "@/lib/api/ventilasi/ventilasi";
import { BilahAmbang, CARA_SELESAI_LABEL, JALAN_NAPAS_LABEL, JENIS_INFO, SENTUH, fmtDurasi, fmtWaktu, menitEpisode } from "./ventilatorUi";

export function RiwayatVentilasi({ items, ringkas, kini, canEdit, onKoreksi, onHapus }: {
  items: VentilasiDTO[];
  ringkas: RingkasVentilasi;
  kini: Date;
  canEdit: boolean;
  onKoreksi: (v: VentilasiDTO) => void;
  onHapus: (v: VentilasiDTO) => void;
}) {
  const urut = [...items].reverse();
  const kode = ringkas.rentang.length === 0 ? null : ringkas.terpanjangJam >= 96 ? "96.72" : "96.71";

  return (
    <aside aria-label="Ringkasan dan riwayat ventilator" className="flex flex-col gap-4">
      <section aria-labelledby="vent-ringkas" className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 id="vent-ringkas" className="text-sm font-semibold text-slate-900">Jam ventilasi invasif</h3>
        <dl className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-slate-50 px-2.5 py-2">
            <dt className="text-[11px] text-slate-500">Total</dt>
            <dd className="text-base font-semibold tabular-nums text-slate-900">{ringkas.jam} jam</dd>
          </div>
          <div className="rounded-lg bg-slate-50 px-2.5 py-2">
            <dt className="text-[11px] text-slate-500">Terpanjang</dt>
            <dd className="text-base font-semibold tabular-nums text-slate-900">{ringkas.terpanjangJam} jam</dd>
          </div>
          <div className="rounded-lg bg-slate-50 px-2.5 py-2">
            <dt className="text-[11px] text-slate-500">Kode prosedur</dt>
            <dd className="text-base font-semibold tabular-nums text-slate-900">{kode ?? "—"}</dd>
          </div>
        </dl>
        {kode && <BilahAmbang jam={ringkas.terpanjangJam} label={`Episode terpanjang ${ringkas.terpanjangJam} dari 96 jam`} />}
        <p className="text-[11px] leading-snug text-slate-600">
          Dikirim ke E-Klaim sebagai jam ventilator ({ringkas.rentang.length > 1 ? "total semua episode" : "satu episode"}). Batas kode:
          kurang dari 96 jam berturut-turut = 96.71, 96 jam atau lebih = 96.72.
        </p>
      </section>

      <section aria-labelledby="vent-riwayat" className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 id="vent-riwayat" className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <History className="size-4 text-slate-500" aria-hidden="true" /> Riwayat ({items.length})
        </h3>
        {urut.length === 0 ? (
          <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">Belum ada catatan ventilator untuk kunjungan ini.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {urut.map((v) => (
              <li key={v.id} className="flex flex-col gap-1.5 rounded-xl px-3 py-2.5 ring-1 ring-slate-200 ring-inset">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-xs font-semibold text-slate-900">{JENIS_INFO[v.jenis].label}</span>
                  <span className="rounded bg-slate-100 px-1.5 text-[10px] font-medium text-slate-600">{JALAN_NAPAS_LABEL[v.jalanNapas]}</span>
                  {v.dariIgd && <span className="rounded bg-slate-100 px-1.5 text-[10px] font-medium text-slate-600">Dari IGD</span>}
                  {!v.selesaiAt && <span className="rounded bg-sky-50 px-1.5 text-[10px] font-medium text-sky-800">Berjalan</span>}
                  {v.koreksi && <span className="rounded bg-amber-50 px-1.5 text-[10px] font-medium text-amber-900">Dikoreksi</span>}
                  <span className="ml-auto text-xs font-semibold tabular-nums text-slate-800">{fmtDurasi(menitEpisode(v, kini))}</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  {fmtWaktu(v.mulaiAt)} – {v.selesaiAt ? fmtWaktu(v.selesaiAt) : "sekarang"}
                  {v.caraSelesai ? ` · ${CARA_SELESAI_LABEL[v.caraSelesai]}` : ""}
                </p>
                <p className="text-[11px] text-slate-500">
                  Mulai: {v.mulaiOleh}
                  {v.selesaiOleh ? ` · Selesai: ${v.selesaiOleh}` : ""}
                </p>
                {v.koreksi && (
                  <p className="text-[11px] text-amber-900">
                    Koreksi {fmtWaktu(v.koreksi.at)} oleh {v.koreksi.oleh}: {v.koreksi.alasan}
                  </p>
                )}
                {v.catatan && <p className="whitespace-pre-line text-[11px] text-slate-700">{v.catatan}</p>}
                {canEdit && !v.dariIgd && (
                  <div className="flex justify-end gap-1.5">
                    <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => onKoreksi(v)}>
                      <Pencil aria-hidden="true" /> Koreksi
                    </Button>
                    <Button type="button" variant="outline" size="xs" className={`${SENTUH} text-rose-700 hover:bg-rose-50 hover:text-rose-800`} onClick={() => onHapus(v)}>
                      <Trash2 aria-hidden="true" /> Hapus
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </aside>
  );
}
