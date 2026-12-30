"use client";

// Census pasien Rawat Inap — bilah saringan (status · cari · kelas · DPJP · tanggal masuk · urut),
// tampilan Kartu ⇄ Daftar, dan halaman. Status dikendalikan induk (ubin ringkasan bisa
// menyaringnya). Hanya status yang benar-benar terderivasi dari worklist yang ditawarkan
// (Dirawat · Di intensif · Pulang hari ini · Selesai). Komponen shadcn: Input · Select · Button · Empty.

import { useEffect, useMemo, useState } from "react";
import { BedDouble, ChevronLeft, ChevronRight, LayoutGrid, List, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { cn } from "@/lib/ui/utils";
import type { RawatInapPatient, RIKelas } from "@/lib/data";
import { RI_KELAS_CFG, RI_KELAS_ORDER } from "./riLandingShared";
import { Segmen, SENTUH } from "./riUi";
import { KartuPasien, TabelPasien } from "./RIPatientCard";

export type CensusStatus = "Aktif" | "Intensif" | "Pulang Hari Ini" | "Selesai" | "Semua";
type Masuk = "Semua" | "hari" | "3" | "7" | "rentang";
type Urut = "masuk" | "nama" | "bed" | "lama";
type Tampilan = "kartu" | "daftar";

const PER_HALAMAN = 12;
const MASUK_LABEL: Record<Masuk, string> = { Semua: "Semua tanggal", hari: "Masuk hari ini", "3": "3 hari terakhir", "7": "7 hari terakhir", rentang: "Rentang tanggal" };
const URUT_LABEL: Record<Urut, string> = { masuk: "Masuk terbaru", lama: "Rawat terlama", nama: "Nama A–Z", bed: "Kode bed" };

// Tampilan dipertahankan antar-kunjungan halaman dalam satu sesi tab (memori, bukan storage).
let tampilanTerakhir: Tampilan = "kartu";

const selesai = (p: RawatInapPatient) => p.status === "Selesai" || p.status === "Pulang Hari Ini";

export const dirawatDiBangsal = (p: RawatInapPatient): boolean => !selesai(p) && !p.diIntensif;

function cocokStatus(p: RawatInapPatient, s: CensusStatus): boolean {
  if (s === "Semua") return true;
  if (s === "Aktif") return dirawatDiBangsal(p);
  if (s === "Intensif") return p.diIntensif;
  if (s === "Selesai") return selesai(p);
  return p.status === s;
}

/** "YYYY-MM-DD" → awal hari LOKAL (bukan UTC seperti `new Date("YYYY-MM-DD")`). */
function awalHari(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function cocokMasuk(admitIso: string, masuk: Masuk, dari: string, sampai: string): boolean {
  if (masuk === "Semua") return true;
  const admit = new Date(admitIso);
  const hariIni = new Date();
  hariIni.setHours(0, 0, 0, 0);
  if (masuk === "rentang") {
    const a = awalHari(dari);
    const b = awalHari(sampai);
    if (a && admit < a) return false;
    if (b) { b.setDate(b.getDate() + 1); if (admit >= b) return false; }
    return true;
  }
  const mundur = masuk === "hari" ? 0 : Number(masuk) - 1;
  const batas = new Date(hariIni);
  batas.setDate(batas.getDate() - mundur);
  return admit >= batas;
}

export default function RIBoard({
  patients, status, onStatus,
}: {
  patients: RawatInapPatient[];
  status: CensusStatus;
  onStatus: (s: CensusStatus) => void;
}) {
  const [q, setQ] = useState("");
  const [kelas, setKelas] = useState<RIKelas | "Semua">("Semua");
  const [dpjp, setDpjp] = useState("Semua");
  const [masuk, setMasuk] = useState<Masuk>("Semua");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [urut, setUrut] = useState<Urut>("masuk");
  const [tampilan, setTampilan] = useState<Tampilan>(tampilanTerakhir);
  const [halaman, setHalaman] = useState(1);

  useEffect(() => { tampilanTerakhir = tampilan; }, [tampilan]);

  // Kembali ke halaman 1 saat saringan berubah — "adjust state during render" (bukan efek).
  const kunciSaring = `${status}|${q}|${kelas}|${dpjp}|${masuk}|${dari}|${sampai}|${urut}`;
  const [kunciLalu, setKunciLalu] = useState(kunciSaring);
  if (kunciLalu !== kunciSaring) { setKunciLalu(kunciSaring); setHalaman(1); }

  const jumlahStatus = useMemo(() => ({
    Aktif: patients.filter(dirawatDiBangsal).length,
    Intensif: patients.filter((p) => p.diIntensif).length,
    "Pulang Hari Ini": patients.filter((p) => p.status === "Pulang Hari Ini").length,
    Selesai: patients.filter(selesai).length,
    Semua: patients.length,
  }), [patients]);

  const kelasHadir = useMemo(() => {
    const ada = new Set(patients.map((p) => p.kelas));
    return RI_KELAS_ORDER.filter((k) => ada.has(k));
  }, [patients]);
  const dpjpHadir = useMemo(() => [...new Set(patients.map((p) => p.dpjp))].sort((a, b) => a.localeCompare(b, "id")), [patients]);

  const hasil = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = patients.filter((p) => {
      if (!cocokStatus(p, status)) return false;
      if (kelas !== "Semua" && p.kelas !== kelas) return false;
      if (dpjp !== "Semua" && p.dpjp !== dpjp) return false;
      if (needle && ![p.name, p.noRM, p.diagnosis, p.noBed, p.ruangan].some((v) => v.toLowerCase().includes(needle))) return false;
      return cocokMasuk(p.admitDate, masuk, dari, sampai);
    });
    const banding: Record<Urut, (a: RawatInapPatient, b: RawatInapPatient) => number> = {
      masuk: (a, b) => b.admitDate.localeCompare(a.admitDate),
      lama: (a, b) => b.hariKe - a.hariKe,
      nama: (a, b) => a.name.localeCompare(b.name, "id"),
      bed: (a, b) => a.noBed.localeCompare(b.noBed, "id", { numeric: true }),
    };
    return rows.sort(banding[urut]);
  }, [patients, status, q, kelas, dpjp, masuk, dari, sampai, urut]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const hal = Math.min(halaman, totalHalaman);
  const tampil = hasil.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN);
  const adaSaringan = q !== "" || kelas !== "Semua" || dpjp !== "Semua" || masuk !== "Semua";

  function hapusSaringan() {
    setQ(""); setKelas("Semua"); setDpjp("Semua"); setMasuk("Semua"); setDari(""); setSampai("");
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Baris 1: status + tampilan */}
      <div className="flex flex-wrap items-center gap-2">
        <Segmen
          label="Saring status kunjungan"
          value={status}
          onChange={onStatus}
          opsi={[
            { value: "Aktif", label: "Dirawat", n: jumlahStatus.Aktif },
            ...(jumlahStatus.Intensif > 0 || status === "Intensif" ? [{ value: "Intensif" as const, label: "Di ruangan intensif", n: jumlahStatus.Intensif }] : []),
            { value: "Pulang Hari Ini", label: "Pulang hari ini", n: jumlahStatus["Pulang Hari Ini"] },
            { value: "Selesai", label: "Selesai", n: jumlahStatus.Selesai },
            { value: "Semua", label: "Semua", n: jumlahStatus.Semua },
          ]}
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
                "flex size-6 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
                tampilan === t ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800",
              )}
            >
              <Ikon aria-hidden="true" className="size-3.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Baris 2: saringan */}
      <div role="toolbar" aria-label="Saringan census" className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, No. RM, bed, diagnosis"
            aria-label="Cari pasien rawat inap"
            className="h-8 bg-white pl-8 text-xs"
          />
        </div>
        <Select value={kelas} onValueChange={(v) => setKelas(v as RIKelas | "Semua")}>
          <SelectTrigger size="sm" aria-label="Saring kelas" className="h-8 bg-white text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Semua" className="text-xs">Semua kelas</SelectItem>
            {kelasHadir.map((k) => (
              <SelectItem key={k} value={k} className="text-xs">
                <span aria-hidden="true" className={cn("size-1.5 rounded-full", RI_KELAS_CFG[k].dot)} />
                {RI_KELAS_CFG[k].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={dpjp} onValueChange={setDpjp}>
          <SelectTrigger size="sm" aria-label="Saring DPJP" className="h-8 max-w-52 bg-white text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Semua" className="text-xs">Semua DPJP</SelectItem>
            {dpjpHadir.map((d) => <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={masuk} onValueChange={(v) => setMasuk(v as Masuk)}>
          <SelectTrigger size="sm" aria-label="Saring tanggal masuk" className="h-8 bg-white text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(MASUK_LABEL) as Masuk[]).map((m) => <SelectItem key={m} value={m} className="text-xs">{MASUK_LABEL[m]}</SelectItem>)}
          </SelectContent>
        </Select>
        {masuk === "rentang" && (
          <div className="flex items-center gap-1.5">
            <DatePicker value={dari} onChange={setDari} placeholder="Dari" className="h-8 w-36 text-xs" />
            <span aria-hidden="true" className="text-xs text-slate-400">–</span>
            <DatePicker value={sampai} onChange={(v) => setSampai(dari && v && v < dari ? dari : v)} placeholder="Sampai" className="h-8 w-36 text-xs" />
          </div>
        )}
        <Select value={urut} onValueChange={(v) => setUrut(v as Urut)}>
          <SelectTrigger size="sm" aria-label="Urutkan" className="h-8 bg-white text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(URUT_LABEL) as Urut[]).map((u) => <SelectItem key={u} value={u} className="text-xs">{URUT_LABEL[u]}</SelectItem>)}
          </SelectContent>
        </Select>
        {adaSaringan && (
          <Button variant="ghost" size="xs" onClick={hapusSaringan} className={cn(SENTUH, "text-slate-600")}>
            <X aria-hidden="true" /> Hapus saringan
          </Button>
        )}
      </div>

      {/* Hasil */}
      {tampil.length === 0 ? (
        <Empty className="rounded-xl bg-white py-12 shadow-xs">
          <EmptyHeader>
            <EmptyMedia variant="icon"><BedDouble aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">
              {patients.length === 0 ? "Belum ada pasien rawat inap" : "Tidak ada pasien yang cocok"}
            </EmptyTitle>
            <EmptyDescription className="text-xs">
              {patients.length === 0 ? "Pasien yang diadmisi dan diterima bangsal akan tampil di sini." : "Ubah status, kata kunci, atau saringan."}
            </EmptyDescription>
          </EmptyHeader>
          {adaSaringan && <Button variant="outline" size="xs" onClick={hapusSaringan}>Hapus saringan</Button>}
        </Empty>
      ) : tampilan === "kartu" ? (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {tampil.map((p) => <li key={p.id}><KartuPasien p={p} /></li>)}
        </ul>
      ) : (
        <TabelPasien rows={tampil} />
      )}

      {/* Kaki: jumlah + halaman */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
          {hasil.length === 0
            ? "Tidak ada hasil"
            : <>Menampilkan {(hal - 1) * PER_HALAMAN + 1}–{Math.min(hal * PER_HALAMAN, hasil.length)} dari {hasil.length} pasien</>}
        </p>
        {totalHalaman > 1 && (
          <nav aria-label="Halaman census" className="flex items-center gap-1">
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
