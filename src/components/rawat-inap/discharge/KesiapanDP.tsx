"use client";

// Sub-tab Kesiapan Pulang (H-1 / hari pulang). Dua kelompok:
//   • Dari rekam medis — DIBACA otomatis (edukasi esensial, rekonsiliasi PKPO 4, resep obat pulang,
//     jadwal kontrol, ringkasan pulang ber-TTE AKP 5.1, tagihan); perbaiki di tab sumbernya.
//   • Konfirmasi petugas — dicentang (instruksi tertulis AKP 5 EP c, akses infus, transportasi,
//     pendamping, alat bantu, home care, FKTP). Butir wajib mengikuti hasil asesmen.
// Simpan = snapshot penuh (termasuk status butir otomatis saat itu) → jejak medikolegal.

import { useId } from "react";
import { ArrowUpRight, CheckCircle2, CircleDashed, CircleHelp, RefreshCw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";
import type { ButirManualState, Checklist } from "./dischargeShared";
import type { AnalisisDP, ButirKesiapan, Tujuan } from "./analisisDP";
import { Bagian, KELAS_INPUT, Lencana, Meter, fmtWaktu } from "./dpUi";

function IkonStatus({ ok }: { ok: boolean | null }) {
  if (ok === true) return <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />;
  if (ok === null) return <CircleHelp className="size-4 text-slate-400" aria-hidden="true" />;
  return <CircleDashed className="size-4 text-amber-600" aria-hidden="true" />;
}

const teksStatus = (b: ButirKesiapan) =>
  b.ok === true ? "Terpenuhi" : b.ok === null ? "Tidak dapat dicek" : b.wajib ? "Belum" : "Belum (opsional)";

function labelTujuan(t: Tujuan): string {
  if ("sub" in t) return t.sub === "edukasi" ? "Buka edukasi" : "Buka";
  return t.tab === "rekonsiliasi" ? "Tab Rekonsiliasi" : t.tab === "resep" ? "Tab Resep" : "Tab Pasien Pulang";
}

export function KesiapanDP({
  an, checklist, muatRme, bisaUbah, berubah, sibuk, onChange, onSimpan, onBuka,
}: {
  an: AnalisisDP;
  checklist: Checklist;
  muatRme: boolean;
  bisaUbah: boolean;
  berubah: boolean;
  sibuk: boolean;
  onChange: (c: Checklist) => void;
  onSimpan: () => void;
  onBuka: (t: Tujuan) => void;
}) {
  const uid = useId();
  const otomatis = an.butir.filter((b) => b.sumber === "otomatis");
  const manual = an.butir.filter((b) => b.sumber === "manual");
  const setManual = (id: string, p: Partial<ButirManualState>) =>
    onChange({ ...checklist, manual: { ...checklist.manual, [id]: { ...(checklist.manual[id] ?? { confirmed: false, catatan: "" }), ...p } } });
  const semua = an.wajibTotal > 0 && an.wajibOk === an.wajibTotal;

  return (
    <div className="grid gap-3">
      <section aria-labelledby={`${uid}-h`} className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="min-w-48 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <h3 id={`${uid}-h`} className="font-medium text-slate-700">Butir wajib terpenuhi</h3>
            <span className="font-semibold text-slate-900 tabular-nums">{an.wajibOk}/{an.wajibTotal}</span>
          </div>
          <Meter className="mt-1.5" nilai={an.wajibOk} maks={an.wajibTotal || 1} label="Butir wajib kesiapan pulang terpenuhi" nada={semua ? "aman" : "aksen"} />
        </div>
        <Lencana nada={semua ? "aman" : an.hariLagi !== null && an.hariLagi <= 1 ? "waspada" : "netral"}>
          {semua ? "Siap dipulangkan" : an.hariLagi !== null && an.hariLagi <= 1 ? "Pulang ≤ 1 hari — lengkapi" : "Belum siap"}
        </Lencana>
      </section>

      <Bagian
        judul="Dari rekam medis"
        ket="Dibaca otomatis — perbaiki di tab sumbernya, status ikut berubah"
        aksi={muatRme ? <span className="flex items-center gap-1 text-[11px] text-slate-500"><Spinner className="size-3" />Memeriksa…</span>
          : <span className="flex items-center gap-1 text-[11px] text-slate-500"><RefreshCw className="size-3" aria-hidden="true" />Terbaru</span>}
      >
        <ul className="divide-y divide-slate-100" aria-busy={muatRme || undefined}>
          {otomatis.map((b) => (
            <li key={b.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
              <IkonStatus ok={b.ok} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-800">
                  {b.label}
                  {!b.wajib && <span className="text-[11px] text-slate-400">opsional</span>}
                </p>
                <p className="text-[11px] text-slate-500">{b.ket}</p>
              </div>
              <span className="sr-only">Status: {teksStatus(b)}</span>
              {b.tujuan && b.ok !== true && (
                <Button type="button" size="xs" variant="outline" onClick={() => onBuka(b.tujuan!)}>
                  {labelTujuan(b.tujuan)}<ArrowUpRight aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Bagian>

      <Bagian judul="Konfirmasi petugas" ket="Centang setelah dipastikan langsung · butir wajib menyesuaikan hasil asesmen">
        <ul className="divide-y divide-slate-100">
          {manual.map((b) => {
            const st = checklist.manual[b.id] ?? { confirmed: false, catatan: "" };
            const cid = `${uid}-${b.id}`;
            return (
              <li key={b.id} className="grid gap-1.5 py-2.5 first:pt-0 last:pb-0 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] @2xl:items-center @2xl:gap-4">
                <div className="flex items-start gap-2.5">
                  <input
                    id={cid}
                    type="checkbox"
                    checked={st.confirmed}
                    disabled={!bisaUbah}
                    onChange={(e) => setManual(b.id, { confirmed: e.target.checked })}
                    className="mt-0.5 size-4 shrink-0 accent-teal-600"
                    aria-describedby={`${cid}-k`}
                  />
                  <div className="min-w-0">
                    <label htmlFor={cid} className={cn("flex flex-wrap items-center gap-1.5 text-sm", st.confirmed ? "text-slate-500" : "text-slate-800")}>
                      {b.label}
                      {b.wajib ? <span className="rounded bg-slate-100 px-1.5 text-[10px] font-medium text-slate-600">Wajib</span>
                        : <span className="text-[11px] text-slate-400">opsional</span>}
                    </label>
                    <p id={`${cid}-k`} className="text-[11px] text-slate-500">{b.ket}</p>
                  </div>
                </div>
                <label htmlFor={`${cid}-c`} className="sr-only">Catatan — {b.label}</label>
                <input
                  id={`${cid}-c`}
                  value={st.catatan}
                  disabled={!bisaUbah}
                  onChange={(e) => setManual(b.id, { catatan: e.target.value })}
                  placeholder="Catatan (opsional)"
                  className={cn(KELAS_INPUT, "py-1 text-xs md:text-xs")}
                  autoComplete="off"
                />
              </li>
            );
          })}
          {checklist.ekstra.map((x) => (
            <li key={x.id} className="flex items-start gap-2.5 py-2.5 text-sm text-slate-600">
              <IkonStatus ok={x.confirmed} />
              <div className="min-w-0">
                <p>{x.label} <span className="text-[11px] text-slate-400">(butir lama)</span></p>
                {x.catatan && <p className="text-[11px] text-slate-500">{x.catatan}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Bagian>

      <Bagian judul="Catatan & instruksi khusus DPJP">
        <label htmlFor={`${uid}-ck`} className="sr-only">Catatan & instruksi khusus DPJP</label>
        <textarea
          id={`${uid}-ck`}
          rows={2}
          disabled={!bisaUbah}
          value={checklist.catatanKhusus}
          onChange={(e) => onChange({ ...checklist, catatanKhusus: e.target.value })}
          placeholder="Instruksi khusus sebelum pulang, pembatasan aktivitas, hal yang perlu dipantau keluarga…"
          className={cn(KELAS_INPUT, "field-sizing-content min-h-16 resize-y")}
        />
      </Bagian>

      {bisaUbah && (
        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/80">
          <p className="text-xs text-slate-500" aria-live="polite">
            {berubah ? <span className="font-medium text-amber-800">Ada perubahan belum disimpan</span>
              : checklist.pencatat ? <>Tersimpan oleh {checklist.pencatat} · {fmtWaktu(checklist.updatedAt)}</> : "Belum pernah disimpan"}
          </p>
          <Button type="button" size="xs" disabled={sibuk || !berubah} onClick={onSimpan}>
            {sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}
            Simpan kesiapan
          </Button>
        </div>
      )}
    </div>
  );
}
