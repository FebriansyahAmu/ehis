"use client";

// Daftar pasien satu tab (Order masuk / Worklist): saringan poli · status · cari · DPJP ·
// penjamin · urutan, tampilan Kartu ⇄ Daftar, halaman. Status & poli dikendalikan induk (ubin
// ringkasan bisa menyetelnya); sisanya lokal per tab. Tabel hanya dipakai bila wadah cukup lebar —
// di wadah sempit tampilan daftar jatuh ke kartu agar tetap terbaca.
// Komponen shadcn: Input · Select · Button · Empty.

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CircleCheck, Inbox, LayoutGrid, List, Search, Users, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/ui/utils";
import type { RJPoli, TipePenjamin } from "@/lib/data";
import type { RJOrderStatus } from "@/lib/rawat-jalan/statusAntreanRJ";
import { PENJAMIN_CFG } from "../rjShared";
import { RJ_STATUS, type RJItem } from "./rjLanding";
import { cocokPoli, PoliStrip, type PoliPilihan } from "./PoliStrip";
import { KartuPasienRJ, TabelPasienRJ, type AksiProps } from "./KartuPasienRJ";
import { Segmen, SENTUH } from "./rjUi";

export type ModeTab = "order" | "worklist" | "belum-selesai";
export type StatusSaring = RJOrderStatus | "Semua";
type Urut = "tunggu" | "terbaru" | "nama";
type Tampilan = "kartu" | "daftar";

const PER_HALAMAN = 12;
const URUT_LABEL: Record<Urut, string> = { tunggu: "Terlama menunggu", terbaru: "Terbaru", nama: "Nama A–Z" };
const STATUS_TAB: Record<ModeTab, StatusSaring[]> = {
  order: ["Semua", "Order_Masuk", "Dipanggil", "Belum_Hadir"],
  worklist: ["Dilayani", "Selesai", "Semua"],
  "belum-selesai": ["Semua", "Dilayani", "Dipanggil", "Order_Masuk", "Belum_Hadir"],
};
const TEKS_TAB: Record<ModeTab, { judul: string; ikon: LucideIcon; kosong: string; ket: string }> = {
  order: {
    judul: "Order masuk rawat jalan",
    ikon: Inbox,
    kosong: "Tidak ada order menunggu",
    ket: "Pasien yang didaftarkan loket ke poli akan muncul di sini untuk dipanggil.",
  },
  worklist: {
    judul: "Worklist pasien rawat jalan",
    ikon: Users,
    kosong: "Belum ada pasien di worklist",
    ket: "Pasien yang sudah diterima akan muncul di sini.",
  },
  "belum-selesai": {
    judul: "Kunjungan rawat jalan yang belum selesai",
    ikon: CircleCheck,
    kosong: "Tidak ada yang tertinggal",
    ket: "Semua kunjungan sebelum hari ini sudah selesai atau dibatalkan.",
  },
};

// Tampilan dipertahankan selama sesi tab (memori, bukan storage).
let tampilanTerakhir: Tampilan = "kartu";

export function WorklistRJ({
  mode, items, status, onStatus, poli, onPoli, milik, now, memuat, periodeAktif, ...aksi
}: AksiProps & {
  mode: ModeTab;
  /** Item dalam cakupan tab ini (sudah dipisah pra/pasca-pelayanan oleh induk). */
  items: readonly RJItem[];
  status: StatusSaring;
  onStatus: (s: StatusSaring) => void;
  poli: PoliPilihan;
  onPoli: (p: PoliPilihan) => void;
  milik: ReadonlySet<RJPoli> | null;
  now: number;
  memuat: boolean;
  periodeAktif: boolean;
}) {
  const [q, setQ] = useState("");
  const [dokter, setDokter] = useState("Semua");
  const [penjamin, setPenjamin] = useState<TipePenjamin | "Semua">("Semua");
  const [urut, setUrut] = useState<Urut>(mode === "worklist" ? "terbaru" : "tunggu");
  const [tampilan, setTampilan] = useState<Tampilan>(tampilanTerakhir);
  const [halaman, setHalaman] = useState(1);
  useEffect(() => { tampilanTerakhir = tampilan; }, [tampilan]);

  // Kembali ke halaman 1 saat saringan berubah — "adjust state during render" (bukan efek).
  const kunci = `${status}|${poli}|${q}|${dokter}|${penjamin}|${urut}`;
  const [kunciLalu, setKunciLalu] = useState(kunci);
  if (kunciLalu !== kunci) { setKunciLalu(kunci); setHalaman(1); }

  const diPoli = useMemo(() => items.filter((it) => cocokPoli(it, poli, milik)), [items, poli, milik]);

  const jumlahStatus = useMemo(() => {
    const n: Record<string, number> = { Semua: diPoli.length };
    for (const it of diPoli) n[it.order] = (n[it.order] ?? 0) + 1;
    return n;
  }, [diPoli]);

  const dokterHadir = useMemo(
    () => [...new Set(diPoli.map((it) => it.dokter).filter((d): d is string => !!d))].sort((a, b) => a.localeCompare(b, "id")),
    [diPoli],
  );
  const penjaminHadir = useMemo(() => {
    const ada = new Set(diPoli.map((it) => it.penjamin));
    return (Object.keys(PENJAMIN_CFG) as TipePenjamin[]).filter((k) => ada.has(k));
  }, [diPoli]);

  const hasil = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = diPoli.filter((it) => {
      if (status !== "Semua" && it.order !== status) return false;
      if (dokter !== "Semua" && it.dokter !== dokter) return false;
      if (penjamin !== "Semua" && it.penjamin !== penjamin) return false;
      if (needle && ![it.nama, it.noRM, it.noKunjungan, it.keluhan, it.nomorAntrean ?? ""].some((v) => v.toLowerCase().includes(needle))) return false;
      return true;
    });
    const banding: Record<Urut, (a: RJItem, b: RJItem) => number> = {
      tunggu: (a, b) => a.waktuIso.localeCompare(b.waktuIso),
      terbaru: (a, b) => b.waktuIso.localeCompare(a.waktuIso),
      nama: (a, b) => a.nama.localeCompare(b.nama, "id"),
    };
    return rows.sort(banding[urut]);
  }, [diPoli, status, dokter, penjamin, q, urut]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const hal = Math.min(halaman, totalHalaman);
  const tampil = hasil.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN);
  const adaSaringan = q !== "" || dokter !== "Semua" || penjamin !== "Semua";
  const hapusSaringan = () => { setQ(""); setDokter("Semua"); setPenjamin("Semua"); };
  const { judul, ikon: IkonKosong, kosong, ket } = TEKS_TAB[mode];

  return (
    <div className="@container flex flex-col gap-3">
      <PoliStrip items={items} value={poli} onChange={onPoli} milik={milik} />

      <div className="flex flex-wrap items-center gap-2">
        <Segmen
          label="Saring status antrean"
          value={status}
          onChange={onStatus}
          opsi={STATUS_TAB[mode].filter((s) => s !== "Belum_Hadir" || s === status || !!jumlahStatus[s]).map((s) => ({
            value: s,
            label: s === "Semua" ? "Semua" : RJ_STATUS[s].label,
            dot: s === "Semua" ? undefined : RJ_STATUS[s].dot,
            n: jumlahStatus[s] ?? 0,
          }))}
        />
        <div role="group" aria-label="Tampilan" className="ml-auto inline-flex gap-0.5 rounded-lg bg-slate-100 p-0.5">
          {([["kartu", LayoutGrid, "Tampilan kartu"], ["daftar", List, "Tampilan daftar"]] as const).map(([t, Ikon, lab]) => (
            <button
              key={t}
              type="button"
              aria-pressed={tampilan === t}
              aria-label={lab}
              title={lab}
              onClick={() => setTampilan(t)}
              className={cn(
                SENTUH,
                "flex size-6 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                tampilan === t ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800",
              )}
            >
              <Ikon aria-hidden="true" className="size-3.5" />
            </button>
          ))}
        </div>
      </div>

      <div role="toolbar" aria-label={`Saringan ${judul}`} className="flex flex-wrap items-center gap-2">
        <div className="relative w-full @lg:w-64">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, No. RM, keluhan"
            aria-label="Cari pasien rawat jalan"
            className="h-8 bg-white pl-8 text-xs"
          />
        </div>
        <Select value={dokter} onValueChange={setDokter}>
          <SelectTrigger size="sm" aria-label="Saring DPJP" className="h-8 max-w-56 bg-white text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent data-accent="sky">
            <SelectItem value="Semua" className="text-xs">Semua DPJP</SelectItem>
            {dokterHadir.map((d) => <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={penjamin} onValueChange={(v) => setPenjamin(v as TipePenjamin | "Semua")}>
          <SelectTrigger size="sm" aria-label="Saring penjamin" className="h-8 bg-white text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent data-accent="sky">
            <SelectItem value="Semua" className="text-xs">Semua penjamin</SelectItem>
            {penjaminHadir.map((k) => <SelectItem key={k} value={k} className="text-xs">{PENJAMIN_CFG[k].label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={urut} onValueChange={(v) => setUrut(v as Urut)}>
          <SelectTrigger size="sm" aria-label="Urutkan" className="h-8 bg-white text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent data-accent="sky">
            {(Object.keys(URUT_LABEL) as Urut[]).map((u) => <SelectItem key={u} value={u} className="text-xs">{URUT_LABEL[u]}</SelectItem>)}
          </SelectContent>
        </Select>
        {adaSaringan && (
          <Button variant="ghost" size="xs" onClick={hapusSaringan} className={cn(SENTUH, "text-slate-600")}>
            <X aria-hidden="true" /> Hapus saringan
          </Button>
        )}
      </div>

      {tampil.length === 0 ? (
        <Empty className={cn("rounded-xl bg-white py-12 shadow-xs", memuat && "opacity-60")}>
          <EmptyHeader>
            <EmptyMedia variant="icon"><IkonKosong aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">
              {items.length === 0 ? kosong : "Tidak ada pasien yang cocok"}
            </EmptyTitle>
            <EmptyDescription className="text-xs">
              {items.length > 0
                ? "Ubah poli, status, kata kunci, atau saringan."
                : mode === "worklist" && periodeAktif ? "Tidak ada kunjungan pada periode ini." : ket}
            </EmptyDescription>
          </EmptyHeader>
          {(adaSaringan || poli !== "Semua" || status !== "Semua") && items.length > 0 && (
            <Button variant="outline" size="xs" onClick={() => { hapusSaringan(); onPoli("Semua"); onStatus("Semua"); }}>
              Tampilkan semua
            </Button>
          )}
        </Empty>
      ) : (
        <div aria-busy={memuat} className={cn("transition-opacity", memuat && "opacity-70")}>
          {tampilan === "daftar" && (
            <div className="hidden @3xl:block">
              <TabelPasienRJ rows={tampil} now={now} caption={judul} {...aksi} />
            </div>
          )}
          <ul className={cn("grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3", tampilan === "daftar" && "@3xl:hidden")}>
            {tampil.map((it) => <li key={it.id}><KartuPasienRJ it={it} now={now} {...aksi} /></li>)}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
          {hasil.length === 0
            ? "Tidak ada hasil"
            : <>Menampilkan {(hal - 1) * PER_HALAMAN + 1}–{Math.min(hal * PER_HALAMAN, hasil.length)} dari {hasil.length} pasien</>}
        </p>
        {totalHalaman > 1 && (
          <nav aria-label="Halaman daftar pasien" className="flex items-center gap-1">
            <Button variant="outline" size="icon-xs" disabled={hal === 1} onClick={() => setHalaman(hal - 1)} aria-label="Halaman sebelumnya" className={SENTUH}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="px-1.5 text-[11px] text-slate-600 tabular-nums">Hal {hal} dari {totalHalaman}</span>
            <Button variant="outline" size="icon-xs" disabled={hal === totalHalaman} onClick={() => setHalaman(hal + 1)} aria-label="Halaman berikutnya" className={SENTUH}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </nav>
        )}
      </div>
    </div>
  );
}
