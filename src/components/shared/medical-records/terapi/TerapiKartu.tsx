"use client";

// Kartu satu terapi: status pemberian, kondisi terkini, sorotan klinis, aksi kecil sesuai status,
// dan lini waktu catatan (terbaru dulu). Hanya catatan TERAKHIR milik sendiri yang bisa dihapus.

import { useState } from "react";
import { AlertTriangle, Ban, CheckCircle2, ChevronDown, Clock, MoreHorizontal, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/ui/utils";
import { CATATAN_PER_JENIS, MENIT_MAKS_KANTONG, type JenisCatatan } from "@/lib/terapi/katalogTerapi";
import { kondisiCairan, kondisiO2, pemberian, sorotan, targetSpo2, urut } from "@/lib/terapi/aturanTerapi";
import { nilaiTargetSpo2 } from "@/lib/vital/oksigen";
import type { CatatanTerapiDTO, TerapiDTO } from "@/lib/api/terapi/terapi";
import { AKSI_LABEL, JENIS_UI, SENTUH, fmtDurasi, fmtWaktu, labelAlat, ringkasCatatan, ringkasInstruksi } from "./terapiUi";

const CATATAN_LABEL: Record<JenisCatatan, string> = { Mulai: "Mulai", Observasi: "Observasi", Ubah: "Perubahan", Reaksi: "Reaksi", Lepas: "Selesai/lepas" };
const TITIK: Record<JenisCatatan, string> = {
  Mulai: "bg-emerald-500", Observasi: "bg-sky-500", Ubah: "bg-teal-500", Reaksi: "bg-red-600", Lepas: "bg-slate-400",
};

const fmtJam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
const sejak = (t: number | null, kini: Date) => (t === null ? null : fmtDurasi((kini.getTime() - t) / 60_000));

function StatusBadge({ t, berjalan, pernah }: { t: TerapiDTO; berjalan: boolean; pernah: boolean }) {
  const base = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset";
  if (t.status === "Selesai") return <span className={cn(base, "bg-slate-50 text-slate-700 ring-slate-200")}><CheckCircle2 className="size-3" aria-hidden="true" />Selesai</span>;
  if (t.status === "Dihentikan") return <span className={cn(base, "bg-slate-50 text-slate-700 ring-slate-200")}><Ban className="size-3" aria-hidden="true" />Dihentikan</span>;
  if (berjalan) return <span className={cn(base, "bg-emerald-50 text-emerald-800 ring-emerald-200")}><span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />Berjalan</span>;
  if (!pernah) return <span className={cn(base, "bg-amber-50 text-amber-800 ring-amber-200")}><Clock className="size-3" aria-hidden="true" />Belum dimulai</span>;
  return <span className={cn(base, "bg-slate-50 text-slate-600 ring-slate-200")}>Tidak berjalan</span>;
}

/** Bilah ringkas (native progress). */
function Bilah({ nilai, maks, label, nada }: { nilai: number; maks: number; label: string; nada: "teal" | "amber" | "red" }) {
  const warna = { teal: "[&::-webkit-progress-value]:bg-teal-600 [&::-moz-progress-bar]:bg-teal-600", amber: "[&::-webkit-progress-value]:bg-amber-500 [&::-moz-progress-bar]:bg-amber-500", red: "[&::-webkit-progress-value]:bg-red-600 [&::-moz-progress-bar]:bg-red-600" }[nada];
  return (
    <progress max={maks} value={Math.min(nilai, maks)} aria-label={label}
      className={cn("block h-1.5 w-full appearance-none overflow-clip rounded-full border-0 bg-slate-200 [&::-webkit-progress-bar]:bg-transparent", warna)} />
  );
}

function Kondisi({ t, kini }: { t: TerapiDTO; kini: Date }) {
  const p = pemberian(t.catatan);
  if (t.jenis === "Cairan") {
    if (!p.berjalan) return null;
    const k = kondisiCairan(t);
    return (
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div><dt className="text-slate-500">Kolf</dt><dd className="font-semibold text-slate-800 tabular-nums">ke-{k.kolfKe ?? "—"} / {t.instruksi.jumlahKolf}</dd></div>
        <div><dt className="text-slate-500">Kecepatan</dt><dd className="font-semibold text-slate-800 tabular-nums">{k.mlPerJam ?? "—"} ml/jam</dd></div>
        <div>
          <dt className="text-slate-500">Skor VIP</dt>
          <dd className={cn("font-semibold tabular-nums", k.vip !== null && k.vip >= 2 ? "text-red-700" : "text-slate-800")}>
            {k.vip ?? "—"}{k.vipAt !== null && <span className="ml-1 font-normal text-slate-500">· {sejak(k.vipAt, kini)} lalu</span>}
          </dd>
        </div>
      </dl>
    );
  }
  if (t.jenis === "Oksigen") {
    if (!p.berjalan) return null;
    const k = kondisiO2(t);
    const tg = targetSpo2(t.instruksi);
    const luar = tg && k.spo2 !== null && nilaiTargetSpo2(k.spo2, tg);
    return (
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div><dt className="text-slate-500">Alat & aliran</dt><dd className="font-semibold text-slate-800">{labelAlat(k.alat, k.flow, k.fio2)}</dd></div>
        <div>
          <dt className="text-slate-500">SpO2 terakhir</dt>
          <dd className={cn("font-semibold tabular-nums", luar ? "text-amber-800" : "text-slate-800")}>
            {k.spo2 !== null ? `${k.spo2}%` : "—"}
            {tg && <span className="ml-1 font-normal text-slate-500">target {tg.min}–{tg.maks}%</span>}
            {k.spo2At !== null && <span className="ml-1 font-normal text-slate-500">· {sejak(k.spo2At, kini)} lalu</span>}
          </dd>
        </div>
      </dl>
    );
  }
  const total = t.instruksi.jumlahKantong;
  const selesai = t.catatan.filter((c) => c.jenis === "Lepas" || c.jenis === "Reaksi").length;
  const lama = p.berjalan && p.mulai ? (kini.getTime() - new Date(p.mulai.waktu).getTime()) / 60_000 : null;
  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-500">Kantong selesai</span>
        <span className="font-semibold text-slate-800 tabular-nums">{selesai} / {total}</span>
      </div>
      <Bilah nilai={selesai} maks={total} label={`Kantong selesai ${selesai} dari ${total}`} nada="teal" />
      {lama !== null && (
        <>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-slate-500">Kantong ke-{String(p.mulai?.data.kantongKe ?? "")} berjalan</span>
            <span className={cn("font-semibold tabular-nums", lama >= MENIT_MAKS_KANTONG ? "text-red-700" : "text-slate-800")}>{fmtDurasi(lama)} / 4 jam</span>
          </div>
          <Bilah nilai={lama} maks={MENIT_MAKS_KANTONG} label="Lama kantong berjalan dari batas 4 jam" nada={lama >= MENIT_MAKS_KANTONG ? "red" : lama >= MENIT_MAKS_KANTONG - 30 ? "amber" : "teal"} />
        </>
      )}
    </div>
  );
}

export function TerapiKartu({
  t, kini, bolehCatat, bolehHapus, onCatat, onAkhiri, onHapus, onHapusCatatan,
}: {
  t: TerapiDTO;
  kini: Date;
  bolehCatat: boolean;
  bolehHapus: boolean;
  onCatat: (jenis: JenisCatatan) => void;
  onAkhiri: () => void;
  onHapus: () => void;
  onHapusCatatan: (c: CatatanTerapiDTO) => void;
}) {
  const [buka, setBuka] = useState(false);
  const ui = JENIS_UI[t.jenis];
  const ring = ringkasInstruksi(t);
  const p = pemberian(t.catatan);
  const aktif = t.status === "Aktif";
  const sorot = sorotan(t, kini);
  const kritis = sorot.some((s) => s.tingkat === "kritis");
  const catatan = urut(t.catatan).reverse();
  const terakhir = catatan[0];
  const tampil = buka ? catatan : catatan.slice(0, 3);
  const totalKantong = t.jenis === "Transfusi" ? t.instruksi.jumlahKantong : Infinity;
  const aksi = CATATAN_PER_JENIS[t.jenis].filter((j) =>
    j === "Mulai" ? !p.berjalan && p.jumlahMulai < totalKantong : p.berjalan,
  );

  return (
    <article
      aria-labelledby={`terapi-${t.id}`}
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-xs",
        aktif ? (kritis ? "border-red-200" : "border-slate-200") : "border-slate-200 bg-slate-50/60",
      )}
    >
      <header className="flex items-start gap-3">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset", ui.latar)}>
          <ui.Icon className={cn("size-4", ui.ikon)} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 id={`terapi-${t.id}`} className="text-sm font-semibold text-slate-900">{ring.judul}</h3>
            <StatusBadge t={t} berjalan={p.berjalan} pernah={p.jumlahMulai > 0} />
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {ui.label} · {fmtWaktu(t.instruksiAt)} · {t.dokterInstruksi}{t.dariIgd && " · dari IGD"}
            {t.sumber !== "Langsung" && <span className="ml-1 rounded bg-amber-50 px-1 font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">TBAK {t.sumber.toLowerCase()}</span>}
          </p>
        </div>
        {aktif && (bolehCatat || (bolehHapus && t.milikSaya && t.catatan.length === 0)) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon-xs" className={SENTUH} aria-label={`Aksi lain ${ring.judul}`}>
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" data-accent="teal" className="text-xs">
              {bolehCatat && <DropdownMenuItem disabled={p.berjalan} onSelect={onAkhiri}>{p.berjalan ? "Akhiri (lepas dulu)" : "Akhiri terapi…"}</DropdownMenuItem>}
              {bolehHapus && t.milikSaya && t.catatan.length === 0 && (
                <DropdownMenuItem variant="destructive" onSelect={onHapus}>Hapus instruksi…</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>

      <ul className="flex flex-col gap-0.5 text-xs text-slate-600">
        {ring.rinci.map((r) => <li key={r}>{r}</li>)}
        <li className="text-slate-500">Indikasi: {t.indikasi}</li>
      </ul>

      {aktif && <Kondisi t={t} kini={kini} />}

      {sorot.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Perlu perhatian">
          {sorot.map((s) => (
            <li key={s.pesan} className={cn("flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset",
              s.tingkat === "kritis" ? "bg-red-50 text-red-800 ring-red-200" : "bg-amber-50 text-amber-900 ring-amber-200")}>
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {s.pesan}
            </li>
          ))}
        </ul>
      )}

      {!aktif && (
        <p className="text-xs text-slate-600">
          {t.status} {fmtWaktu(t.berakhirAt)} oleh {t.berakhirOleh}{t.alasanBerakhir ? ` — ${t.alasanBerakhir}` : ""}
        </p>
      )}

      {aktif && bolehCatat && aksi.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {aksi.map((j) => (
            <Button key={j} type="button" size="xs" variant={j === "Reaksi" ? "outline" : j === "Mulai" ? "default" : "outline"}
              className={cn(SENTUH,
                j === "Mulai" && "bg-teal-700 text-white hover:bg-teal-800",
                j === "Reaksi" && "border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800")}
              onClick={() => onCatat(j)}>
              {AKSI_LABEL[t.jenis][j]}
            </Button>
          ))}
        </div>
      )}

      {catatan.length > 0 && (
        <div className="border-t border-slate-100 pt-2">
          <ol id={`catatan-${t.id}`} className="flex flex-col gap-2" aria-label="Catatan pelaksanaan">
            {tampil.map((c) => (
              <li key={c.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-start gap-2 text-xs">
                <time dateTime={c.waktu} className="pt-px font-semibold text-slate-700 tabular-nums" title={fmtWaktu(c.waktu)}>{fmtJam(c.waktu)}</time>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <span className={cn("size-1.5 shrink-0 rounded-full", TITIK[c.jenis])} aria-hidden="true" />
                    {CATATAN_LABEL[c.jenis]}
                  </p>
                  <p className={cn("text-slate-600", c.jenis === "Reaksi" && "font-medium text-red-800")}>{ringkasCatatan(t.jenis, c)}</p>
                  {c.catatan && <p className="text-slate-500">{c.catatan}</p>}
                  <p className="flex items-center gap-1 text-[11px] text-slate-400"><UserRound className="size-3" aria-hidden="true" />{c.oleh}</p>
                </div>
                {aktif && bolehCatat && c.id === terakhir?.id && c.milikSaya && (
                  <Button type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "text-slate-400 hover:text-red-700")}
                    aria-label={`Hapus catatan ${CATATAN_LABEL[c.jenis]} ${fmtJam(c.waktu)}`} onClick={() => onHapusCatatan(c)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ol>
          {catatan.length > 3 && (
            <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "mt-1 text-slate-600")}
              aria-expanded={buka} aria-controls={`catatan-${t.id}`} onClick={() => setBuka((b) => !b)}>
              <ChevronDown className={cn("transition-transform motion-reduce:transition-none", buka && "rotate-180")} aria-hidden="true" />
              {buka ? "Ringkas" : `Lihat semua (${catatan.length})`}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
