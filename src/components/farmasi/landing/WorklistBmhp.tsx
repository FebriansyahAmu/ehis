"use client";

// Worklist BMHP Farmasi — order BMHP dari unit klinis (IGD/RI/RJ). BMHP = konsumsi langsung: satu
// langkah "Terima & keluarkan" (Menunggu → Selesai + stok OUT dari depo), tanpa telaah. Karena
// mengurangi stok, aksi lewat dialog konfirmasi yang menyebut depo & isi barang.
// Saringan: tahap (Belum diterima / Selesai hari ini / Semua) · unit · cari. Komponen shadcn:
// Input · Button · Badge · Collapsible · Dialog · Empty.

import { useId, useMemo, useState } from "react";
import { ChevronDown, PackageCheck, Search, Stethoscope, Syringe, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Segmen } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import type { BmhpOrderFarmasiDTO } from "@/lib/api/bmhpOrder/bmhpOrder";
import { bmhpOrderStatusCfg, formatRp } from "@/components/shared/medical-records/orderBmhp/bmhpOrderShared";
import type { UnitAsal } from "../farmasiShared";
import { PRIORITAS_BADGE, UNIT_CFG, fmtMenit, fmtWaktuSingkat } from "./farmasiLanding";

type Saring = "belum" | "selesai" | "semua";

const biaya = (o: BmhpOrderFarmasiDTO) => o.items.reduce((s, it) => s + (it.harga ?? 0) * it.jumlah, 0);
const unitOf = (u: string): UnitAsal => (u in UNIT_CFG ? (u as UnitAsal) : "Rawat Jalan");
const cocok = (o: BmhpOrderFarmasiDTO, s: Saring) =>
  s === "semua" ? true : s === "belum" ? o.status === "Menunggu" : o.status === "Selesai";
const PRIO = (p: string) => (p === "CITO" || p === "Segera" ? p : null);

export function WorklistBmhp({
  items, memuat, now, bolehKeluarkan, busyId, onKeluarkan,
}: {
  items: readonly BmhpOrderFarmasiDTO[];
  memuat: boolean;
  now: number;
  bolehKeluarkan: boolean;
  busyId: string | null;
  /** Resolve = berhasil (dialog ditutup); reject = galat sudah diumumkan induk. */
  onKeluarkan: (o: BmhpOrderFarmasiDTO) => Promise<boolean>;
}) {
  const judulId = useId();
  const [saring, setSaring] = useState<Saring>("belum");
  const [unit, setUnit] = useState<UnitAsal | "Semua">("Semua");
  const [q, setQ] = useState("");
  const [konfirmasi, setKonfirmasi] = useState<BmhpOrderFarmasiDTO | null>(null);

  const dasar = useMemo(() => {
    const kata = q.trim().toLowerCase();
    return items.filter((o) =>
      (unit === "Semua" || unitOf(o.unit) === unit) &&
      (!kata || [o.namaPasien, o.noRM, o.noOrder, o.depoNama, o.penulis, ...o.items.map((i) => i.nama)].join(" ").toLowerCase().includes(kata)),
    );
  }, [items, q, unit]);
  const n = { belum: dasar.filter((o) => cocok(o, "belum")).length, selesai: dasar.filter((o) => cocok(o, "selesai")).length, semua: dasar.length };
  const tampil = useMemo(() => {
    const r = dasar.filter((o) => cocok(o, saring));
    // Belum diterima: CITO dulu, lalu terlama. Lainnya: terbaru.
    return saring === "belum"
      ? r.sort((a, b) => Number(b.prioritas === "CITO") - Number(a.prioritas === "CITO") || a.createdAt.localeCompare(b.createdAt))
      : r.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [dasar, saring]);
  const disaring = q.trim() !== "" || unit !== "Semua";

  return (
    <section aria-labelledby={judulId} className="@container flex flex-col gap-3">
      <h2 id={judulId} className="sr-only">Worklist BMHP</h2>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2.5 shadow-xs ring-1 ring-slate-200">
        <Segmen
          label="Status order BMHP"
          value={saring}
          onChange={setSaring}
          opsi={[
            { value: "belum", label: "Belum diterima", dot: "bg-amber-500", n: n.belum },
            { value: "selesai", label: "Dikeluarkan", dot: "bg-emerald-500", n: n.selesai },
            { value: "semua", label: "Semua", n: n.semua },
          ]}
        />
        <Segmen
          label="Unit asal"
          value={unit}
          onChange={setUnit}
          opsi={[
            { value: "Semua" as const, label: "Semua unit" },
            ...(Object.keys(UNIT_CFG) as UnitAsal[]).map((u) => ({ value: u, label: UNIT_CFG[u].singkat, dot: UNIT_CFG[u].dot })),
          ]}
        />
        <search className="relative ml-auto min-w-48 flex-1 basis-56">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari pasien, No. RM, barang, depo…"
            aria-label="Cari order BMHP"
            className="h-7 bg-white pl-8 text-xs"
          />
        </search>
        {disaring && (
          <Button variant="ghost" size="xs" onClick={() => { setQ(""); setUnit("Semua"); }} className="text-slate-600">
            <X aria-hidden="true" /> Bersihkan
          </Button>
        )}
      </div>

      <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
        {memuat && items.length === 0 ? "Memuat order BMHP…" : `${tampil.length} order`}
      </p>

      {memuat && items.length === 0 ? (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3" aria-hidden="true">
          {Array.from({ length: 3 }, (_, i) => <li key={i} className="h-40 animate-pulse rounded-xl bg-white shadow-xs ring-1 ring-slate-200 motion-reduce:animate-none" />)}
        </ul>
      ) : tampil.length === 0 ? (
        <Empty className="rounded-xl bg-white py-10 shadow-xs ring-1 ring-slate-200">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Syringe aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{disaring ? "Tidak ada order yang cocok" : saring === "belum" ? "Tidak ada order BMHP menunggu" : "Belum ada order BMHP"}</EmptyTitle>
            <EmptyDescription className="text-xs">Order BMHP dari IGD, rawat inap, dan rawat jalan muncul di sini untuk dikeluarkan dari depo.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {tampil.map((o) => (
            <li key={o.id}>
              <KartuBmhp o={o} now={now} boleh={bolehKeluarkan} busy={busyId === o.id} sibukLain={busyId !== null} onKeluarkan={() => setKonfirmasi(o)} />
            </li>
          ))}
        </ul>
      )}

      <Dialog open={konfirmasi !== null} onOpenChange={(v) => { if (!v && busyId === null) setKonfirmasi(null); }}>
        <DialogContent data-accent="emerald" className="sm:max-w-md">
          {konfirmasi && (
            <>
              <DialogHeader>
                <DialogTitle className="text-sm">Terima &amp; keluarkan BMHP?</DialogTitle>
                <DialogDescription className="text-xs">
                  {konfirmasi.namaPasien} · {konfirmasi.noRM}. Stok dikeluarkan dari <b className="font-semibold text-slate-800">{konfirmasi.depoNama || "depo tujuan"}</b> dan order dinyatakan selesai.
                </DialogDescription>
              </DialogHeader>
              <ul className="max-h-60 overflow-y-auto rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                {konfirmasi.items.map((it) => (
                  <li key={it.id} className="flex items-baseline justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0">
                    <span className="min-w-0 truncate text-slate-700">{it.nama}</span>
                    <span className="shrink-0 font-semibold text-slate-900 tabular-nums">{it.jumlah} {it.satuan}</span>
                  </li>
                ))}
              </ul>
              <DialogFooter className="gap-2">
                <Button variant="outline" size="xs" onClick={() => setKonfirmasi(null)} disabled={busyId !== null} className="bg-white">Batal</Button>
                <Button
                  size="xs"
                  disabled={busyId !== null}
                  onClick={async () => { if (await onKeluarkan(konfirmasi)) setKonfirmasi(null); }}
                >
                  {busyId === konfirmasi.id ? <Spinner className="size-3" /> : <PackageCheck aria-hidden="true" />}
                  Terima &amp; keluarkan
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function KartuBmhp({
  o, now, boleh, busy, sibukLain, onKeluarkan,
}: {
  o: BmhpOrderFarmasiDTO;
  now: number;
  boleh: boolean;
  busy: boolean;
  sibukLain: boolean;
  onKeluarkan: () => void;
}) {
  const cfg = bmhpOrderStatusCfg(o.status);
  const u = UNIT_CFG[unitOf(o.unit)];
  const prio = PRIO(o.prioritas);
  const masuk = Date.parse(o.createdAt);
  const belum = o.status === "Menunggu";
  const tunggu = belum ? Math.max(0, Math.floor((now - masuk) / 60_000)) : null;
  const total = biaya(o);
  return (
    <article className={cn("flex h-full flex-col gap-2.5 rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200", belum && "ring-amber-200", prio === "CITO" && belum && "ring-rose-200")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] leading-tight font-semibold text-slate-900">{o.namaPasien}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <span aria-hidden="true" className={cn("size-1.5 rounded-full", u.dot)} />{u.singkat}
            </span>
            <span aria-hidden="true">·</span><span>{o.noRM}</span>
            <span aria-hidden="true">·</span><span className="truncate">{o.noOrder}</span>
          </p>
        </div>
        <Badge className={cn("h-5 gap-1.5 rounded-full px-2 text-[10px] font-semibold", cfg.badge)}>
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", cfg.dot)} />{cfg.label}
        </Badge>
      </div>

      {prio && (
        <Badge className={cn("h-5 rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset", PRIORITAS_BADGE[prio])}>{prio}</Badge>
      )}

      <Collapsible className="rounded-lg bg-slate-50">
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="truncate">
            {o.items.length} barang · {o.items.slice(0, 2).map((i) => i.nama).join(", ")}{o.items.length > 2 && "…"}
          </span>
          <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-slate-400 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="border-t border-slate-200/70 px-2.5 py-1">
            {o.items.map((it) => (
              <li key={it.id} className="flex items-baseline justify-between gap-2 py-1 text-[11px]">
                <span className="min-w-0">
                  <span className="block truncate text-slate-700">{it.nama}</span>
                  {it.keterangan && <span className="block truncate text-muted-foreground">{it.keterangan}</span>}
                </span>
                <span className="shrink-0 font-semibold text-slate-800 tabular-nums">{it.jumlah} {it.satuan}</span>
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>

      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
        <span className="flex min-w-0 flex-1 basis-32 items-center gap-1">
          <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate">{o.penulis || "—"}</span>
        </span>
        <time dateTime={o.createdAt} className="text-muted-foreground tabular-nums">{fmtWaktuSingkat(masuk, now)}</time>
        {tunggu !== null && (
          <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ring-1 ring-inset", tunggu >= 30 ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-slate-50 text-slate-600 ring-slate-200")}>
            menunggu {fmtMenit(tunggu)}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
        <span className="truncate text-[11px] text-muted-foreground">
          {o.depoNama ? <>Depo {o.depoNama}</> : "Depo belum ditentukan"}
          {total > 0 && <> · <span className="text-slate-700 tabular-nums">{formatRp(total)}</span></>}
        </span>
        {belum ? (
          boleh ? (
            <Button size="xs" onClick={onKeluarkan} disabled={sibukLain}>
              {busy ? <Spinner className="size-3" /> : <PackageCheck aria-hidden="true" />}
              Terima &amp; keluarkan<span className="sr-only"> BMHP {o.namaPasien}</span>
            </Button>
          ) : <span className="text-[11px] text-muted-foreground">Menunggu depo</span>
        ) : null}
      </div>
    </article>
  );
}
