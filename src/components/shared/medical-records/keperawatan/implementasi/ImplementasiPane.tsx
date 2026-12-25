"use client";

// Sub-tab Implementasi (tahap ke-4 proses keperawatan). Ringkasan shift berjalan (sorotan diagnosa
// yang belum diimplementasikan) + form catat sesi + riwayat. Pasien demo (non-UUID) → lokal saja.

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ListChecks, PauseCircle } from "lucide-react";
import type { AsuhanKeperawatanEntry } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import {
  catatImplementasi, hapusImplementasi, listImplementasi, type ImplementasiDTO,
} from "@/lib/api/keperawatan/implementasi";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import { shiftDariJam } from "@/lib/keperawatan/implementasi/aturanImplementasi";
import CatatImplementasi, { DRAF_IMPLEMENTASI, type SesiBaru } from "./CatatImplementasi";
import RiwayatImplementasi from "./RiwayatImplementasi";
import HapusImplementasiDialog from "./HapusImplementasiDialog";
import { SHIFT_UI, jendelaShift } from "./implementasiUi";

interface Props {
  kunjunganId: string;
  isPersisted: boolean;
  asuhan: AsuhanKeperawatanEntry[];
  petugas: string;
  onBukaRencana: () => void;
  /** Dilaporkan ke induk untuk lencana sub-tab (jumlah tindakan shift berjalan). */
  onJumlahShift?: (n: number) => void;
}

export default function ImplementasiPane({ kunjunganId, isPersisted, asuhan, petugas, onBukaRencana, onJumlahShift }: Props) {
  const [rows, setRows] = useState<ImplementasiDTO[]>([]);
  const [memuat, setMemuat] = useState(isPersisted);
  const [hapusTarget, setHapusTarget] = useState<ImplementasiDTO | null>(null);
  const [fokus, setFokus] = useState<{ asuhanId: string; n: number } | null>(null);
  const [kini, setKini] = useState(() => new Date());

  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    listImplementasi(kunjunganId, ac.signal)
      .then(setRows)
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        toast.error("Gagal memuat implementasi", e instanceof ApiError ? e.message : undefined);
      })
      .finally(() => { if (!ac.signal.aborted) setMemuat(false); });
    return () => ac.abort();
  }, [isPersisted, kunjunganId]);

  // Jendela shift diperbarui tiap menit agar sorotan "shift ini" tidak basi.
  useEffect(() => {
    const t = setInterval(() => setKini(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const aktif = useMemo(() => asuhan.filter((a) => a.aktif !== false && a.statusLuaran !== "Teratasi"), [asuhan]);
  const jendela = useMemo(() => jendelaShift(kini), [kini]);
  const diShift = useMemo(() => rows.filter((r) => {
    const t = new Date(r.waktu).getTime();
    return t >= jendela.mulai.getTime() && t < jendela.selesai.getTime();
  }), [rows, jendela.mulai, jendela.selesai]);

  const hitungShift = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of diShift) m.set(r.asuhanId, (m.get(r.asuhanId) ?? 0) + 1);
    return m;
  }, [diShift]);

  const belum = aktif.filter((a) => !hitungShift.has(a.id));
  const nDilakukan = diShift.filter((r) => r.status === "Dilakukan").length;
  const nTertunda = diShift.length - nDilakukan;

  useEffect(() => { onJumlahShift?.(diShift.length); }, [diShift.length, onJumlahShift]);

  async function simpan(sesi: SesiBaru): Promise<boolean> {
    if (!isPersisted) {
      const a = asuhan.find((x) => x.id === sesi.asuhanId);
      const sesiId = `demo-${Date.now()}`;
      const baru: ImplementasiDTO[] = sesi.items.map((it, i) => ({
        id: `${sesiId}-${i}`, asuhanId: sesi.asuhanId, sesiId,
        diagnosa: a?.diagnosa ?? "", kodeSdki: a?.kodeSdki ?? "",
        kategori: it.kategori, tindakan: it.tindakan, dariRencana: it.dariRencana ?? true,
        status: it.status, respon: it.respon ?? "", alasan: it.alasan ?? null, alasanCatatan: it.alasanCatatan ?? "",
        sifat: it.sifat ?? "Mandiri", pemberiInstruksi: it.pemberiInstruksi ?? "",
        waktu: sesi.waktu, shift: shiftDariJam(new Date(sesi.waktu).getHours()), perawat: petugas || "Demo", milikSaya: true,
      }));
      setRows((r) => [...baru, ...r].sort((x, y) => y.waktu.localeCompare(x.waktu)));
      toast.info("Pasien demo — implementasi tidak disimpan ke database");
      return true;
    }
    try {
      setRows(await kirimSekali(DRAF_IMPLEMENTASI.kunci(kunjunganId), sesi, (isi, id) => catatImplementasi(kunjunganId, isi, id)));
      toast.success("Implementasi dicatat", `${sesi.items.length} tindakan`);
      return true;
    } catch (e) {
      toast.error("Gagal menyimpan implementasi", e instanceof ApiError ? e.message : undefined);
      return false;
    }
  }

  async function hapus(target: ImplementasiDTO, alasan: string): Promise<boolean> {
    if (!isPersisted) { setRows((r) => r.filter((x) => x.id !== target.id)); return true; }
    try {
      await hapusImplementasi(kunjunganId, target.id, { alasan });
      setRows((r) => r.filter((x) => x.id !== target.id));
      toast.success("Catatan implementasi dihapus");
      return true;
    } catch (e) {
      toast.error("Gagal menghapus", e instanceof ApiError ? e.message : undefined);
      return false;
    }
  }

  const diagnosaOpsi = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rows) if (!m.has(r.asuhanId)) m.set(r.asuhanId, `${r.kodeSdki ? `${r.kodeSdki} · ` : ""}${r.diagnosa}`);
    return [...m.entries()].map(([id, label]) => ({ id, label: label.length > 60 ? `${label.slice(0, 57)}…` : label }));
  }, [rows]);

  const jamShift = `${String(jendela.mulai.getHours()).padStart(2, "0")}.00–${String(jendela.selesai.getHours()).padStart(2, "0")}.00`;

  return (
    <div className="flex flex-col gap-3">
      {/* Ringkasan shift berjalan */}
      <section aria-label="Ringkasan shift berjalan" className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1", SHIFT_UI[jendela.shift])}>Shift {jendela.shift}</span>
          <span className="text-[11px] text-slate-400 tabular-nums">{jamShift}</span>
        </div>
        <dl className="mt-2 grid grid-cols-2 gap-2 @3xl:grid-cols-4">
          <Ubin ikon={ListChecks} label="Tindakan tercatat" nilai={diShift.length} nada="slate" />
          <Ubin ikon={CheckCircle2} label="Dilakukan" nilai={nDilakukan} nada="emerald" />
          <Ubin ikon={PauseCircle} label="Ditunda / tidak dilakukan" nilai={nTertunda} nada={nTertunda > 0 ? "amber" : "slate"} />
          <Ubin ikon={AlertTriangle} label="Diagnosa belum diimplementasi" nilai={belum.length} nada={belum.length > 0 ? "amber" : "emerald"} />
        </dl>
        {aktif.length > 0 && (
          belum.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5">
              <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0 text-amber-600" />
              <span className="text-[11px] font-medium text-amber-800">Belum ada implementasi di shift ini:</span>
              {belum.map((a) => (
                <button key={a.id} type="button" onClick={() => setFokus((f) => ({ asuhanId: a.id, n: (f?.n ?? 0) + 1 }))}
                  className="max-w-64 truncate rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-200 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-amber-500">
                  {a.kodeSdki ? `${a.kodeSdki} · ` : ""}{a.diagnosa}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800">
              <CheckCircle2 aria-hidden="true" className="size-3.5 text-emerald-600" />
              Semua diagnosa aktif sudah diimplementasikan di shift ini.
            </p>
          )
        )}
      </section>

      <div className="grid items-start gap-3 @5xl:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
        <CatatImplementasi kunjunganId={kunjunganId} asuhan={aktif} hitungShift={hitungShift} fokus={fokus}
          petugas={petugas} onSimpan={simpan} onBukaRencana={onBukaRencana} />
        <div className="@5xl:sticky @5xl:top-4 @5xl:max-h-[calc(100vh-140px)] @5xl:flex @5xl:flex-col">
          <RiwayatImplementasi rows={rows} memuat={memuat} diagnosaOpsi={diagnosaOpsi} onHapus={setHapusTarget} />
        </div>
      </div>

      <HapusImplementasiDialog target={hapusTarget} onClose={() => setHapusTarget(null)} onHapus={hapus} />
    </div>
  );
}

const NADA = {
  slate:   { box: "bg-slate-50",   ikon: "text-slate-400",   nilai: "text-slate-800" },
  emerald: { box: "bg-emerald-50", ikon: "text-emerald-600", nilai: "text-emerald-800" },
  amber:   { box: "bg-amber-50",   ikon: "text-amber-600",   nilai: "text-amber-800" },
} as const;

function Ubin({ ikon: Ikon, label, nilai, nada }: { ikon: IconComponent; label: string; nilai: number; nada: keyof typeof NADA }) {
  const n = NADA[nada];
  return (
    <div className={cn("flex items-center gap-2 rounded-lg px-2.5 py-2", n.box)}>
      <Ikon aria-hidden="true" className={cn("size-4 shrink-0", n.ikon)} />
      <div className="min-w-0">
        <dt className="truncate text-[10px] font-medium text-slate-500">{label}</dt>
        <dd className={cn("text-base font-semibold leading-tight tabular-nums", n.nilai)}>{nilai}</dd>
      </div>
    </div>
  );
}
