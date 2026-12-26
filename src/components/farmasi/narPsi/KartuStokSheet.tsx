"use client";

import { useMemo, useState } from "react";
import { ArrowRight, FileText, ShieldCheck, TriangleAlert, User } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Segmen } from "@/components/shared/landing/Segmen";
import { adalahUuid } from "@/lib/core/uuid";
import { cn } from "@/lib/ui/utils";
import type { RegisterNpMutasiDTO, RegisterNpObatDTO } from "@/lib/schemas/farmasi/registerNarPsi";
import { GolonganBadge, StatusStokBadge } from "./RekapNarPsi";
import { MUTASI_CFG, angka, bertanda, fmtTanggal, fmtWaktu, labelBulan } from "./narPsiShared";
import { SisaDibuang } from "./SisaDibuang";

type SaringJenis = "semua" | "masuk" | "keluar" | "lain";

function cocok(m: RegisterNpMutasiDTO, s: SaringJenis) {
  if (s === "semua") return true;
  if (s === "masuk") return m.delta > 0 && m.jenis !== "ADJUST" && m.jenis !== "OPNAME";
  if (s === "keluar") return m.delta < 0 && m.jenis !== "ADJUST" && m.jenis !== "OPNAME";
  return m.jenis === "ADJUST" || m.jenis === "OPNAME" || m.delta === 0;
}

export function KartuStokSheet({
  obat, bulan, lokasiNama, onOpenChange,
}: {
  obat: RegisterNpObatDTO | null;
  bulan: string;
  lokasiNama: string;
  onOpenChange: (buka: boolean) => void;
}) {
  return (
    <Sheet open={obat !== null} onOpenChange={onOpenChange}>
      <SheetContent data-accent="emerald" className="w-full gap-0 sm:max-w-2xl">
        {obat && <Isi key={obat.obatId} o={obat} bulan={bulan} lokasiNama={lokasiNama} />}
      </SheetContent>
    </Sheet>
  );
}

function Isi({ o, bulan, lokasiNama }: { o: RegisterNpObatDTO; bulan: string; lokasiNama: string }) {
  const [saring, setSaring] = useState<SaringJenis>("semua");
  const n = useMemo(() => ({
    semua: o.mutasi.length,
    masuk: o.mutasi.filter((m) => cocok(m, "masuk")).length,
    keluar: o.mutasi.filter((m) => cocok(m, "keluar")).length,
    lain: o.mutasi.filter((m) => cocok(m, "lain")).length,
  }), [o.mutasi]);
  const tampil = useMemo(() => o.mutasi.filter((m) => cocok(m, saring)), [o.mutasi, saring]);
  const narkotika = o.kategori === "Narkotika";

  return (
    <>
      <SheetHeader className="gap-1 border-b border-slate-200 pr-12">
        <span className="flex items-center gap-1.5">
          <GolonganBadge golongan={o.golongan} />
          <StatusStokBadge o={o} />
        </span>
        <SheetTitle className="text-base">{o.nama}</SheetTitle>
        <SheetDescription className="text-xs">
          {[o.namaDagang && o.namaDagang !== o.nama ? o.namaDagang : null, o.kekuatan, o.bentuk].filter(Boolean).join(" · ")}
          {" · "}Kartu stok {labelBulan(bulan)} · {lokasiNama}
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        <section aria-label="Alur saldo bulan ini" className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 ring-inset">
          <dl className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
            <Alur label="Stok awal" nilai={angka(o.awal)} />
            <ArrowRight aria-hidden="true" className="size-3.5 text-slate-400" />
            <Alur label="Masuk" nilai={`+${angka(o.masuk)}`} kelas="text-emerald-700" />
            <Alur label="Keluar" nilai={`−${angka(o.keluar)}`} kelas="text-rose-700" ket={o.keluarResep > 0 ? `${angka(o.keluarResep)} untuk resep` : undefined} />
            <Alur label="Penyesuaian" nilai={bertanda(o.penyesuaian)} kelas={o.penyesuaian === 0 ? "text-slate-500" : "text-amber-700"} />
            <ArrowRight aria-hidden="true" className="size-3.5 text-slate-400" />
            <Alur label="Stok akhir" nilai={angka(o.akhir)} kelas="text-slate-900" tebal />
            <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
              Saldo kini {o.punyaStok ? `${angka(o.saldoKini)} ${o.satuan}` : "—"}{o.rop > 0 && <> · ROP {angka(o.rop)}</>}
            </span>
          </dl>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <h3 id="judul-kartu-stok" className="text-xs font-semibold text-slate-800">Mutasi</h3>
          <Segmen<SaringJenis>
            label="Saring jenis mutasi"
            value={saring}
            onChange={setSaring}
            className="ml-auto"
            opsi={[
              { value: "semua", label: "Semua", n: n.semua },
              { value: "masuk", label: "Masuk", n: n.masuk, dot: "bg-emerald-500" },
              { value: "keluar", label: "Keluar", n: n.keluar, dot: "bg-rose-500" },
              { value: "lain", label: "Penyesuaian & antar lokasi", n: n.lain, dot: "bg-amber-500" },
            ]}
          />
        </div>

        {tampil.length === 0 ? (
          <Empty className="rounded-xl border border-dashed border-slate-200 py-10">
            <EmptyHeader>
              <EmptyTitle className="text-sm">Tidak ada mutasi</EmptyTitle>
              <EmptyDescription className="text-xs">
                {o.mutasi.length === 0 ? `Tidak ada pergerakan stok pada ${labelBulan(bulan)}.` : "Tidak ada mutasi untuk saringan ini."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ol aria-labelledby="judul-kartu-stok" className="flex flex-col divide-y divide-slate-100 rounded-xl bg-white ring-1 ring-slate-200">
            {tampil.map((m) => <BarisMutasi key={m.id} m={m} satuan={o.satuan} narkotika={narkotika} />)}
          </ol>
        )}

        <SisaDibuang sisa={o.sisaDibuang} />

        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Kartu stok dibaca dari ledger Inventory. Penerimaan, transfer, dan stok opname dicatat di modul Inventory;
          pengeluaran ke pasien tercatat otomatis saat resep diserahkan.
        </p>
      </div>
    </>
  );
}

function Alur({ label, nilai, kelas, ket, tebal }: { label: string; nilai: string; kelas?: string; ket?: string; tebal?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] text-muted-foreground">{label}</dt>
      <dd className={cn("text-sm tabular-nums", tebal ? "font-semibold" : "font-medium", kelas)}>{nilai}</dd>
      {ket && <dd className="text-[10px] text-muted-foreground tabular-nums">{ket}</dd>}
    </div>
  );
}

function BarisMutasi({ m, satuan, narkotika }: { m: RegisterNpMutasiDTO; satuan: string; narkotika: boolean }) {
  const cfg = MUTASI_CFG[m.jenis];
  const w = fmtWaktu(m.waktu);
  const lokasi = m.jenis === "TRANSFER"
    ? `${m.lokasiAsal ?? "?"} → ${m.lokasiTujuan ?? "?"}`
    : m.lokasiTujuan ?? m.lokasiAsal;
  const tanpaCekGanda = narkotika && m.resep !== null && !m.pembalikan && m.resep.doubleCheck !== true;

  return (
    <li className="grid grid-cols-[4.5rem_1fr_auto] gap-x-3 gap-y-1 px-3 py-2.5 text-xs">
      <span className="text-slate-600 tabular-nums">
        {w.tgl}
        <span className="block text-[11px] text-muted-foreground">{w.jam}</span>
      </span>

      <div className="min-w-0">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className={cn("rounded-md px-1.5 py-px text-[10px] font-medium ring-1 ring-inset", cfg.badge)}>
            {m.pembalikan ? "Pembatalan serah" : cfg.label}
          </span>
          {m.refNo && !adalahUuid(m.refNo) && (
            <span className="inline-flex min-w-0 items-center gap-1 text-[11px] text-slate-500">
              <FileText aria-hidden="true" className="size-3 shrink-0" />
              <span className="truncate tabular-nums">{m.refNo}</span>
            </span>
          )}
          {lokasi && <span className="truncate text-[11px] text-muted-foreground">· {lokasi}</span>}
        </span>

        {m.resep ? (
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-600">
            <User aria-hidden="true" className="size-3 text-slate-400" />
            <span className="font-medium text-slate-800">{m.resep.namaPasien}</span>
            <span className="tabular-nums">{m.resep.noRM}</span>
            <span>· {m.resep.dokter}</span>
            {m.resep.apoteker && <span>· diserahkan {m.resep.apoteker}</span>}
            {m.resep.penerima && <span>· diterima {m.resep.penerima}</span>}
            {m.resep.petugas2 && (
              <span className="inline-flex items-center gap-0.5 text-emerald-700">
                <ShieldCheck aria-hidden="true" className="size-3" />cek ganda {m.resep.petugas2}
              </span>
            )}
            {tanpaCekGanda && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-1 text-amber-800 ring-1 ring-amber-200 ring-inset">
                <TriangleAlert aria-hidden="true" className="size-3" />cek ganda tidak tercatat
              </span>
            )}
          </p>
        ) : (
          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            {m.petugas}{m.alasan && <> · {m.alasan}</>}
          </p>
        )}
        {m.batch.length > 0 && (
          <p className="mt-0.5 text-[11px] text-slate-600 tabular-nums">
            Batch {m.batch.map(({ batchNo, kedaluwarsa }) => (kedaluwarsa ? `${batchNo} (ED ${fmtTanggal(kedaluwarsa)})` : batchNo)).join(", ")}
          </p>
        )}
      </div>

      <span className="text-right tabular-nums">
        <span className={cn(
          "block text-[13px] font-semibold",
          m.delta > 0 ? "text-emerald-700" : m.delta < 0 ? "text-rose-700" : "text-slate-400",
        )}>
          {bertanda(m.delta)}
        </span>
        <span className="block text-[11px] text-muted-foreground">saldo {angka(m.saldo)} {satuan}</span>
      </span>
    </li>
  );
}

