"use client";

// Daftar pasien satu tab landing IGD (Order masuk / Pasien di IGD): saringan level triase · tahap
// (ditangani/selesai) · cari · DPJP · urutan, tampilan Kartu ⇄ Daftar, halaman. Triase & tahap
// dikendalikan induk (ubin ringkasan bisa menyetelnya); sisanya lokal per tab. Urutan bawaan =
// prioritas triase (P1 → belum ditriase → P2 → P3 → P4), lalu yang paling lama menunggu.
// Tabel hanya bila wadah cukup lebar; di wadah sempit tampilan daftar jatuh ke kartu.
// Komponen shadcn: Input · Select · Button · Empty.

import { useMemo, useState } from "react";
import { BedDouble, CheckCircle2, ChevronLeft, ChevronRight, Inbox, LayoutGrid, List, Search, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import { TRIASE_CFG, URUTAN_TRIASE, hitungTriase, kunciTriase, peringkat, type IgdItem, type KunciTriase } from "./igdLanding";
import { KartuPasienIGD, TabelPasienIGD, type AksiProps } from "./KartuPasienIGD";

export type ModeTab = "order" | "pasien";
export type SaringTriase = KunciTriase | "Semua";
export type TahapPasien = "Dilayani" | "Selesai";
type Urut = "prioritas" | "terlama" | "terbaru" | "nama";
type Tampilan = "kartu" | "daftar";

const PER_HALAMAN = 12;
const URUT_LABEL: Record<Urut, string> = {
  prioritas: "Prioritas triase",
  terlama: "Terlama di IGD",
  terbaru: "Terbaru",
  nama: "Nama A–Z",
};

// Tampilan dipertahankan selama sesi tab (memori, bukan storage).
let tampilanTerakhir: Tampilan = "kartu";

const waktuUrut = (it: IgdItem) => (it.tahap === "Selesai" && it.selesaiIso ? it.selesaiIso : it.waktuIso);

export function WorklistIGD({
  mode, items, triase, onTriase, tahap, onTahap, now, memuat, ...aksi
}: AksiProps & {
  mode: ModeTab;
  /** Item dalam cakupan tab (order saja, atau pasien ditangani + selesai). */
  items: readonly IgdItem[];
  triase: SaringTriase;
  onTriase: (t: SaringTriase) => void;
  tahap: TahapPasien;
  onTahap: (t: TahapPasien) => void;
  now: number;
  memuat: boolean;
}) {
  const [q, setQ] = useState("");
  const [belumDiadmisi, setBelumDiadmisi] = useState(false);
  const [dokter, setDokter] = useState("Semua");
  const [urutPilih, setUrut] = useState<Urut | null>(null); // null = bawaan per tahap
  const [tampilan, setTampilanState] = useState<Tampilan>(tampilanTerakhir);
  const [halaman, setHalaman] = useState(1);
  const setTampilan = (t: Tampilan) => { tampilanTerakhir = t; setTampilanState(t); };

  const selesaiView = mode === "pasien" && tahap === "Selesai";
  const urut: Urut = urutPilih ?? (selesaiView ? "terbaru" : "prioritas");

  // Cakupan tahap (tab pasien: ditangani ⇄ selesai) → dasar hitungan saringan triase.
  const setahap = useMemo(
    () => (mode === "order" ? items : items.filter((it) => it.tahap === tahap)),
    [items, mode, tahap],
  );
  const nBelumDiadmisi = setahap.filter((it) => it.belumDiadmisi).length;
  const hanyaBelumDiadmisi = belumDiadmisi && nBelumDiadmisi > 0;
  const cakupan = useMemo(
    () => (hanyaBelumDiadmisi ? setahap.filter((it) => it.belumDiadmisi) : setahap),
    [hanyaBelumDiadmisi, setahap],
  );
  const nTahap = useMemo(() => ({
    Dilayani: items.filter((it) => it.tahap === "Dilayani").length,
    Selesai: items.filter((it) => it.tahap === "Selesai").length,
  }), [items]);
  const nTriase = useMemo(() => hitungTriase(cakupan), [cakupan]);
  const dokterOpsi = useMemo(
    () => [...new Set(cakupan.map((it) => it.dokter).filter((d): d is string => !!d))].sort((a, b) => a.localeCompare(b, "id")),
    [cakupan],
  );

  const tersaring = useMemo(() => {
    const kata = q.trim().toLowerCase();
    const rows = cakupan.filter((it) =>
      (triase === "Semua" || kunciTriase(it.triase) === triase)
      && (dokter === "Semua" || it.dokter === dokter)
      && (!kata || it.nama.toLowerCase().includes(kata) || it.noRM.toLowerCase().includes(kata)
        || it.noKunjungan.toLowerCase().includes(kata) || it.keluhan.toLowerCase().includes(kata)),
    );
    return rows.sort((a, b) => {
      if (urut === "nama") return a.nama.localeCompare(b.nama, "id");
      if (urut === "terbaru") return waktuUrut(b).localeCompare(waktuUrut(a));
      if (urut === "terlama") return a.waktuIso.localeCompare(b.waktuIso);
      return peringkat(a.triase) - peringkat(b.triase) || a.waktuIso.localeCompare(b.waktuIso);
    });
  }, [cakupan, triase, dokter, q, urut]);

  const total = Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN));
  const hal = Math.min(halaman, total);
  const paged = tersaring.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN);
  const disaring = triase !== "Semua" || dokter !== "Semua" || q.trim() !== "";
  const ulangHal = () => setHalaman(1);

  function hapusSaringan() { setQ(""); setDokter("Semua"); onTriase("Semua"); ulangHal(); }

  const label = mode === "order" ? "order" : selesaiView ? "kunjungan selesai" : "pasien ditangani";
  const idCaption = `tabel-igd-${mode}`;

  return (
    <div className="@container flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {mode === "pasien" && (
          <Segmen
            label="Tahap pasien"
            value={tahap}
            onChange={(v) => { onTahap(v); ulangHal(); }}
            opsi={[
              { value: "Dilayani", label: "Sedang ditangani", n: nTahap.Dilayani, dot: "bg-sky-500" },
              { value: "Selesai", label: "Selesai", n: nTahap.Selesai, dot: "bg-emerald-500" },
            ]}
          />
        )}
        <Segmen
          label="Saring level triase"
          value={triase}
          onChange={(v) => { onTriase(v); ulangHal(); }}
          opsi={[
            { value: "Semua", label: "Semua", n: cakupan.length },
            ...URUTAN_TRIASE.filter((k) => k !== "Belum" || nTriase.Belum > 0 || triase === "Belum").map((k) => ({
              value: k as SaringTriase,
              label: k === "Belum" ? "Belum ditriase" : k,
              n: nTriase[k],
              dot: TRIASE_CFG[k].dot,
            })),
          ]}
        />
        {nBelumDiadmisi > 0 && (
          <Button
            variant={hanyaBelumDiadmisi ? "secondary" : "outline"}
            size="xs"
            aria-pressed={hanyaBelumDiadmisi}
            onClick={() => { setBelumDiadmisi(!hanyaBelumDiadmisi); ulangHal(); }}
            className={cn(SENTUH, "tabular-nums", hanyaBelumDiadmisi && "bg-amber-100 text-amber-900 hover:bg-amber-200")}
          >
            <BedDouble aria-hidden="true" />
            Belum diadmisi {nBelumDiadmisi}
          </Button>
        )}
      </div>

      <search className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={q}
            onChange={(e) => { setQ(e.target.value); ulangHal(); }}
            placeholder="Cari nama, No. RM, No. kunjungan, keluhan"
            aria-label={`Cari ${label}`}
            autoComplete="off"
            spellCheck={false}
            className="h-8 bg-white pl-8 text-xs"
          />
        </div>
        <Select value={dokter} onValueChange={(v) => { setDokter(v); ulangHal(); }}>
          <SelectTrigger size="sm" aria-label="Saring DPJP" className="h-8 max-w-56 bg-white text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent data-accent="sky">
            <SelectItem value="Semua" className="text-xs">Semua DPJP</SelectItem>
            {dokterOpsi.map((d) => <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>)}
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
        {disaring && (
          <Button variant="ghost" size="xs" onClick={hapusSaringan} className="text-slate-600">
            <X aria-hidden="true" /> Hapus saringan
          </Button>
        )}
        <Segmen
          label="Tampilan"
          value={tampilan}
          onChange={setTampilan}
          className="ml-auto"
          opsi={[
            { value: "kartu", label: <><LayoutGrid aria-hidden="true" className="size-3.5" /><span className="sr-only @lg:not-sr-only">Kartu</span></> },
            { value: "daftar", label: <><List aria-hidden="true" className="size-3.5" /><span className="sr-only @lg:not-sr-only">Daftar</span></> },
          ]}
        />
      </search>

      <p role="status" className="text-[11px] text-slate-500 tabular-nums">
        {tersaring.length} {label}
        {disaring && <> dari {cakupan.length}</>}
        {total > 1 && <> · halaman {hal}/{total}</>}
      </p>

      {paged.length === 0 ? (
        <Empty className={cn("rounded-xl bg-white py-12 shadow-xs", memuat && "opacity-60")}>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {mode === "order" ? <Inbox aria-hidden="true" /> : selesaiView ? <CheckCircle2 aria-hidden="true" /> : <Users aria-hidden="true" />}
            </EmptyMedia>
            <EmptyTitle className="text-sm">
              {disaring ? "Tidak ada yang cocok" : mode === "order" ? "Tidak ada order menunggu" : selesaiView ? "Belum ada kunjungan selesai" : "Belum ada pasien ditangani"}
            </EmptyTitle>
            <EmptyDescription className="text-xs">
              {disaring
                ? "Ubah kata pencarian atau hapus saringan."
                : mode === "order"
                  ? "Order IGD dari pendaftaran muncul di sini dan dicek ulang tiap menit."
                  : selesaiView ? "Pasien yang diselesaikan tampil di sini dengan rekam medis terkunci." : "Terima order untuk mulai menangani pasien."}
            </EmptyDescription>
          </EmptyHeader>
          {disaring && (
            <Button variant="outline" size="xs" onClick={hapusSaringan}><X aria-hidden="true" /> Hapus saringan</Button>
          )}
        </Empty>
      ) : (
        <>
          {tampilan === "daftar" && (
            <div className="hidden @3xl:block">
              <TabelPasienIGD rows={paged} now={now} caption={`Daftar ${label} IGD`} idCaption={idCaption} {...aksi} />
            </div>
          )}
          <ul className={cn("grid grid-cols-1 gap-2.5 @xl:grid-cols-2 @5xl:grid-cols-3", tampilan === "daftar" && "@3xl:hidden", memuat && "opacity-80")}>
            {paged.map((it) => (
              <li key={it.id}><KartuPasienIGD it={it} now={now} {...aksi} /></li>
            ))}
          </ul>
        </>
      )}

      {total > 1 && (
        <nav aria-label={`Halaman ${label}`} className="flex items-center justify-between gap-2 pt-1">
          <p className="text-[11px] text-slate-500 tabular-nums">
            {(hal - 1) * PER_HALAMAN + 1}–{Math.min(hal * PER_HALAMAN, tersaring.length)} dari {tersaring.length}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-xs" className={SENTUH} onClick={() => setHalaman(hal - 1)} disabled={hal === 1} aria-label="Halaman sebelumnya">
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="px-1.5 text-[11px] text-slate-600 tabular-nums">{hal} / {total}</span>
            <Button variant="outline" size="icon-xs" className={SENTUH} onClick={() => setHalaman(hal + 1)} disabled={hal === total} aria-label="Halaman berikutnya">
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
