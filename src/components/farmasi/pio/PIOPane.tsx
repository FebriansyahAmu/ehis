"use client";

// Pelayanan Informasi Obat (PIO) — PMK 72/2016 Ps. 27–29. Log pertanyaan dari dokter/perawat/pasien/
// keluarga yang dijawab apoteker. Ringkasan (ubin = saringan) · saring status/kategori/cari · kartu
// pertanyaan (urut: urgent menunggu → menunggu terlama → terbaru) · detail + form jawab/rujuk di Sheet ·
// catat pertanyaan baru di Dialog. Target respons: Urgent ≤ 15 menit, Reguler ≤ 60 menit.
// Data masih store memori (mock) — reaktif lewat usePIOLogs, belum ada backend PIO.
// Komponen shadcn: Button · Input · Select · Empty · Sheet · Dialog.

import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Hourglass, Plus, Search, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Segmen } from "@/components/shared/landing/Segmen";
import { UbinSaring } from "../landing/UbinSaring";
import { KATEGORI_LIST, dalamTarget, fmtDurasi, waktuMasuk, type KategoriPIO, type LogPIO } from "./pioShared";
import { KartuPIO, usePIOLogs } from "./pioUi";
import { PIODetailSheet } from "./PIODetailSheet";
import { CatatPIODialog } from "./CatatPIODialog";

type SaringStatus = "Pending" | "lewat" | "Terjawab" | "Dirujuk" | "semua";
const SEMUA_KATEGORI = "semua";
const PER_HALAMAN = 12;

function urutkan(a: LogPIO, b: LogPIO): number {
  const pa = a.status === "Pending", pb = b.status === "Pending";
  if (pa !== pb) return pa ? -1 : 1;
  if (pa) {
    const ua = a.urgensi === "Urgent", ub = b.urgensi === "Urgent";
    if (ua !== ub) return ua ? -1 : 1;
    return waktuMasuk(a).getTime() - waktuMasuk(b).getTime(); // menunggu terlama dulu
  }
  return waktuMasuk(b).getTime() - waktuMasuk(a).getTime(); // terjawab terbaru dulu
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

export default function PIOPane() {
  const logs = usePIOLogs();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const [status, setStatus] = useState<SaringStatus>("Pending");
  const [kategori, setKategori] = useState<string>(SEMUA_KATEGORI);
  const [cari, setCari] = useState("");
  const [halaman, setHalaman] = useState(1);
  const [bukaId, setBukaId] = useState<string | null>(null);
  const [catat, setCatat] = useState(false);

  const r = useMemo(() => {
    const pending = logs.filter((l) => l.status === "Pending");
    const dijawab = logs.filter((l) => l.status !== "Pending" && l.waktuResponsMenit !== undefined);
    const tepat = dijawab.filter((l) => dalamTarget(l, now)).length;
    return {
      pending: pending.length,
      urgent: pending.filter((l) => l.urgensi === "Urgent").length,
      lewat: pending.filter((l) => !dalamTarget(l, now)).length,
      terjawab: logs.filter((l) => l.status === "Terjawab").length,
      dirujuk: logs.filter((l) => l.status === "Dirujuk").length,
      tepatPct: dijawab.length ? Math.round((tepat / dijawab.length) * 100) : null,
      median: median(dijawab.map((l) => l.waktuResponsMenit!)),
      total: logs.length,
    };
  }, [logs, now]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return logs
      .filter((l) =>
        (status === "semua" ||
          (status === "lewat" ? l.status === "Pending" && !dalamTarget(l, now) : l.status === status)) &&
        (kategori === SEMUA_KATEGORI || l.kategori === kategori) &&
        (!q || `${l.pertanyaan} ${l.namaPenanya} ${l.unitAsal ?? ""} ${l.noRM ?? ""} ${l.jawaban ?? ""}`.toLowerCase().includes(q)),
      )
      .sort(urutkan);
  }, [logs, status, kategori, cari, now]);

  const jmlHalaman = Math.max(1, Math.ceil(tampil.length / PER_HALAMAN));
  const hal = Math.min(halaman, jmlHalaman);
  const potong = tampil.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN);
  const terbuka = bukaId ? logs.find((l) => l.id === bukaId) ?? null : null;
  const adaSaringan = status !== "Pending" || kategori !== SEMUA_KATEGORI || cari.trim() !== "";
  const pilihStatus = (s: SaringStatus) => { setStatus(s); setHalaman(1); };

  return (
    <div className="@container flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
          <BookOpen className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-slate-900">Pelayanan informasi obat</h2>
          <p className="text-[11px] text-muted-foreground">PMK 72/2016 Ps. 27–29 · target respons urgent ≤ 15 mnt, reguler ≤ 60 mnt</p>
        </div>
        <Button size="xs" onClick={() => setCatat(true)}><Plus />Catat pertanyaan</Button>
      </header>

      <ul aria-label="Ringkasan PIO" className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        <UbinSaring ikon={Hourglass} nada="bg-amber-100 text-amber-700" label="Menunggu jawaban" nilai={String(r.pending)}
          ket={r.urgent > 0 ? `${r.urgent} urgent` : r.pending > 0 ? "Semua reguler" : "Tidak ada antrean"}
          sorot={r.pending > 0 ? "amber" : undefined} aktif={status === "Pending"} onClick={() => pilihStatus("Pending")} />
        <UbinSaring ikon={Timer} nada="bg-rose-100 text-rose-700" label="Lewat target" nilai={String(r.lewat)}
          ket={r.lewat > 0 ? "Segera jawab atau rujuk" : "Semua dalam target"}
          sorot={r.lewat > 0 ? "rose" : undefined} aktif={status === "lewat"} onClick={() => pilihStatus("lewat")} />
        <UbinSaring ikon={CheckCircle2} nada="bg-emerald-100 text-emerald-700" label="Terjawab" nilai={String(r.terjawab)}
          ket={r.tepatPct !== null ? `${r.tepatPct}% sesuai target${r.dirujuk ? ` · ${r.dirujuk} dirujuk` : ""}` : "Belum ada jawaban"}
          aktif={status === "Terjawab"} onClick={() => pilihStatus("Terjawab")} />
        <UbinSaring ikon={BookOpen} nada="bg-sky-100 text-sky-700" label="Median waktu respons" nilai={r.median !== null ? fmtDurasi(r.median) : "—"}
          ket={`${r.total} pertanyaan tercatat`} aktif={status === "semua"} onClick={() => pilihStatus("semua")} />
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <Segmen<SaringStatus>
          label="Status pertanyaan"
          value={status}
          onChange={pilihStatus}
          opsi={[
            { value: "Pending", label: "Menunggu", n: r.pending, dot: "bg-amber-500" },
            { value: "lewat", label: "Lewat target", n: r.lewat, dot: "bg-rose-500" },
            { value: "Terjawab", label: "Terjawab", n: r.terjawab, dot: "bg-emerald-500" },
            { value: "Dirujuk", label: "Dirujuk", n: r.dirujuk, dot: "bg-slate-400" },
            { value: "semua", label: "Semua", n: r.total },
          ]}
        />
        <Select value={kategori} onValueChange={(v) => { setKategori(v); setHalaman(1); }}>
          <SelectTrigger size="sm" aria-label="Kategori" className="w-44 text-xs data-[size=sm]:h-7">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SEMUA_KATEGORI} className="text-xs">Semua kategori</SelectItem>
            {KATEGORI_LIST.map((k: KategoriPIO) => <SelectItem key={k} value={k} className="text-xs">{k}</SelectItem>)}
          </SelectContent>
        </Select>
        <search className="relative ml-auto w-full max-w-64 @3xl:w-64">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={cari}
            onChange={(e) => { setCari(e.target.value); setHalaman(1); }}
            placeholder="Cari pertanyaan, penanya, No. RM"
            aria-label="Cari pertanyaan"
            className="h-7 pl-7 text-xs"
          />
        </search>
        {adaSaringan && (
          <Button size="xs" variant="ghost" onClick={() => { pilihStatus("Pending"); setKategori(SEMUA_KATEGORI); setCari(""); }}>
            Bersihkan
          </Button>
        )}
      </div>

      <p role="status" className="-mt-2 text-[11px] text-muted-foreground tabular-nums">{tampil.length} dari {r.total} pertanyaan</p>

      {potong.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-slate-300 bg-white py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon"><BookOpen /></EmptyMedia>
            <EmptyTitle className="text-sm">{status === "Pending" && !cari && kategori === SEMUA_KATEGORI ? "Tidak ada pertanyaan menunggu" : "Tidak ada pertanyaan yang cocok"}</EmptyTitle>
            <EmptyDescription className="text-xs">
              {status === "Pending" ? "Pertanyaan baru dari unit klinis atau yang Anda catat akan muncul di sini." : "Ubah saringan atau kata kunci pencarian."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul aria-label="Daftar pertanyaan" className="grid grid-cols-1 gap-2 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {potong.map((l) => (
            <li key={l.id}><KartuPIO l={l} now={now} aktif={l.id === bukaId} onBuka={setBukaId} /></li>
          ))}
        </ul>
      )}

      {jmlHalaman > 1 && (
        <nav aria-label="Halaman pertanyaan" className="flex items-center justify-end gap-1 text-[11px] text-muted-foreground tabular-nums">
          <Button size="xs" variant="outline" disabled={hal <= 1} onClick={() => setHalaman(hal - 1)}>Sebelumnya</Button>
          <span className="px-1">Halaman {hal} dari {jmlHalaman}</span>
          <Button size="xs" variant="outline" disabled={hal >= jmlHalaman} onClick={() => setHalaman(hal + 1)}>Berikutnya</Button>
        </nav>
      )}

      <PIODetailSheet log={terbuka} now={now} onOpenChange={(b) => !b && setBukaId(null)} />
      <CatatPIODialog open={catat} onOpenChange={setCatat} onTersimpan={(id) => { pilihStatus("Pending"); setBukaId(id); }} />
    </div>
  );
}
