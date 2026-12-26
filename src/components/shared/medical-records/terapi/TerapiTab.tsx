"use client";

// Tab "Terapi" — SATU komponen bersama rekam medis IGD · Rawat Inap · Rawat Jalan.
// Tiga terapi non-resep: cairan infus (NICE CG174), oksigen (BTS 2017), transfusi darah (PMK 91/2015).
// Alur: instruksi (dokter / TBAK) → catatan pelaksanaan perawat → akhiri. Sorotan klinis dihitung
// dari aturan murni lib/terapi/aturanTerapi (ikut diperbarui tiap menit). Pasien demo → keterangan saja.

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Info, Loader2, Plus, RefreshCw, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/contexts/SessionContext";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { JENIS_TERAPI, type JenisCatatan, type JenisTerapi } from "@/lib/terapi/katalogTerapi";
import { pemberian, sorotan } from "@/lib/terapi/aturanTerapi";
import {
  akhiriTerapi, buatTerapi, catatTerapi, getTerapi, hapusCatatanTerapi, hapusTerapi,
  type CatatanTerapiDTO, type TerapiDTO, type TerapiStateDTO,
} from "@/lib/api/terapi/terapi";
import { useDokterKunjungan } from "@/components/shared/dokter/useDokterKunjungan";
import { AkhiriDialog, HapusDialog } from "./AksiTerapiDialog";
import { CatatDialog } from "./CatatDialog";
import { InstruksiDialog } from "./InstruksiDialog";
import { TerapiKartu } from "./TerapiKartu";
import { JENIS_UI, SENTUH, UUID_RE, errMsg, ringkasInstruksi } from "./terapiUi";

type Dialog =
  | { k: "instruksi"; jenis: JenisTerapi }
  | { k: "catat"; t: TerapiDTO; jenis: JenisCatatan }
  | { k: "akhiri"; t: TerapiDTO }
  | { k: "hapus"; t: TerapiDTO }
  | { k: "hapusCatatan"; t: TerapiDTO; c: CatatanTerapiDTO };

function useKini(aktif: boolean): Date {
  const [kini, setKini] = useState(() => new Date());
  useEffect(() => {
    if (!aktif) return;
    const t = window.setInterval(() => setKini(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, [aktif]);
  return kini;
}

/** Urutan kartu aktif: ada sorotan kritis → berjalan → belum dimulai → lainnya; lalu terbaru. */
function bobot(t: TerapiDTO, kini: Date): number {
  const s = sorotan(t, kini);
  if (s.some((x) => x.tingkat === "kritis")) return 0;
  if (s.length) return 1;
  const p = pemberian(t.catatan);
  if (p.berjalan) return 2;
  return p.jumlahMulai === 0 ? 3 : 4;
}

function Ubin({ label, nilai, nada, ket }: { label: string; nilai: number; nada: "emerald" | "red" | "amber" | "slate"; ket: string }) {
  const warna = {
    emerald: "text-emerald-700", red: "text-red-700", amber: "text-amber-700", slate: "text-slate-700",
  }[nada];
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-xs">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className={cn("text-xl font-semibold tabular-nums", nilai > 0 ? warna : "text-slate-400")}>{nilai}</p>
      <p className="text-[11px] text-slate-500">{ket}</p>
    </div>
  );
}

export default function TerapiTab({ kunjunganId, unitLabel }: { kunjunganId: string; unitLabel: string }) {
  const isDb = UUID_RE.test(kunjunganId);
  const { session, can } = useSession();
  const [state, setState] = useState<TerapiStateDTO | null>(null);
  const [loading, setLoading] = useState(isDb);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [lihat, setLihat] = useState<"aktif" | "riwayat">("aktif");
  const [saring, setSaring] = useState<JenisTerapi | null>(null);

  const items = useMemo(() => state?.items ?? [], [state]);
  const adaAktif = items.some((t) => t.status === "Aktif");
  const kini = useKini(adaAktif);
  const isDokter = !!session?.roles.includes("Dokter");
  const daftarDokter = useDokterKunjungan(isDb ? kunjunganId : null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      setState(await getTerapi(kunjunganId, signal));
      setLoadError(null);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setLoadError(errMsg(e, "Gagal memuat terapi"));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [kunjunganId]);

  useEffect(() => {
    if (!isDb) return;
    const ac = new AbortController();
    void load(ac.signal);
    return () => ac.abort();
  }, [isDb, load]);

  const tutup = () => { setDialog(null); setGalat(null); };
  /** Versi terbaru terapi di dialog (sesudah muat ulang karena galat) — mencegah 409 berulang. */
  const segar = (t: TerapiDTO) => items.find((x) => x.id === t.id) ?? t;

  const run = async (fn: () => Promise<unknown>, judul: string, pesan?: string) => {
    setBusy(true);
    setGalat(null);
    try {
      await fn();
      toast.success(judul, pesan);
      setDialog(null);
      await load();
    } catch (e) {
      setGalat(errMsg(e, "Aksi terapi gagal"));
      await load();
    } finally {
      setBusy(false);
    }
  };

  const ringkas = useMemo(() => {
    const aktif = items.filter((t) => t.status === "Aktif");
    return {
      aktif: aktif.length,
      riwayat: items.length - aktif.length,
      berjalan: aktif.filter((t) => pemberian(t.catatan).berjalan).length,
      kritis: aktif.filter((t) => sorotan(t, kini).some((s) => s.tingkat === "kritis")).length,
      waspada: aktif.filter((t) => { const s = sorotan(t, kini); return s.length > 0 && !s.some((x) => x.tingkat === "kritis"); }).length,
      belum: aktif.filter((t) => pemberian(t.catatan).jumlahMulai === 0).length,
    };
  }, [items, kini]);

  const tampil = useMemo(() => {
    const list = items.filter((t) => (lihat === "aktif" ? t.status === "Aktif" : t.status !== "Aktif") && (!saring || t.jenis === saring));
    if (lihat === "riwayat") return list.sort((a, b) => (b.berakhirAt ?? "").localeCompare(a.berakhirAt ?? ""));
    return list.sort((a, b) => bobot(a, kini) - bobot(b, kini) || b.instruksiAt.localeCompare(a.instruksiAt));
  }, [items, lihat, saring, kini]);

  if (!isDb) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">
        <Info className="mt-0.5 size-5 shrink-0 text-sky-600" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-slate-800">Terapi</p>
          <p className="mt-0.5 text-xs">Tersedia untuk kunjungan {unitLabel} yang tercatat di database (bukan pasien demo).</p>
        </div>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-12 text-xs text-slate-500" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Memuat terapi…
      </div>
    );
  }
  if (loadError || !state) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
        <AlertTriangle className="size-5 shrink-0 text-red-600" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-xs font-medium text-red-800">{loadError ?? "Terapi tidak tersedia"}</p>
        <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => { setLoading(true); void load(); }}>
          <RefreshCw aria-hidden="true" /> Coba lagi
        </Button>
      </div>
    );
  }

  const dilayani = state.kunjunganStatus === "InService";
  const bolehBuat = dilayani && can("clinical.tindakan", "create");
  const bolehCatat = can("clinical.tindakan", "update");
  const bolehHapus = can("clinical.tindakan", "delete");
  const perhatian = ringkas.kritis + ringkas.waspada;

  return (
    <div className="@container flex flex-col gap-4" data-accent="teal">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-1.5 text-base font-semibold text-slate-900">
            <Syringe className="size-4 text-teal-600" aria-hidden="true" /> Terapi
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Instruksi & pemantauan cairan infus, oksigen, dan transfusi darah. Obat tetap lewat Resep, ventilasi lewat tab Ventilator.
          </p>
        </div>
        {bolehBuat && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Instruksi baru">
            {JENIS_TERAPI.map((j) => {
              const ui = JENIS_UI[j];
              return (
                <Button key={j} type="button" size="xs" variant="outline" className={SENTUH} onClick={() => setDialog({ k: "instruksi", jenis: j })}>
                  <Plus aria-hidden="true" />
                  <ui.Icon className={ui.ikon} aria-hidden="true" />
                  {ui.baru}
                </Button>
              );
            })}
          </div>
        )}
      </header>

      {!dilayani && (
        <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 ring-1 ring-inset ring-slate-200">
          <Info className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
          Instruksi baru hanya untuk pasien yang sedang dilayani. Terapi yang ada tetap bisa dicatat selama rekam medis belum dikunci.
        </p>
      )}

      <section aria-label="Ringkasan terapi" className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        <Ubin label="Sedang berjalan" nilai={ringkas.berjalan} nada="emerald" ket="Infus terpasang / O2 / kantong" />
        <Ubin label="Perlu perhatian" nilai={perhatian} nada={ringkas.kritis ? "red" : "amber"} ket={ringkas.kritis ? `${ringkas.kritis} kritis` : "Sorotan aktif"} />
        <Ubin label="Belum dimulai" nilai={ringkas.belum} nada="amber" ket="Instruksi belum dijalankan" />
        <Ubin label="Riwayat" nilai={ringkas.riwayat} nada="slate" ket="Selesai / dihentikan" />
      </section>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200">
        <Tabs value={lihat} onValueChange={(v) => setLihat(v as typeof lihat)}>
          <TabsList variant="line" aria-label="Tampilan terapi" className="h-9 gap-1">
            {([["aktif", "Aktif", ringkas.aktif], ["riwayat", "Riwayat", ringkas.riwayat]] as const).map(([v, label, n]) => (
              <TabsTrigger key={v} value={v}
                className="flex-none px-2.5 text-xs text-slate-500 after:h-0 after:border-b-2 after:border-teal-600 after:bg-transparent hover:text-slate-800 data-[state=active]:text-teal-800">
                {label} <span className="text-[10px] text-slate-400 tabular-nums">{n}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="mb-1.5 flex flex-wrap gap-1 @xl:ml-auto" role="group" aria-label="Saring jenis terapi">
          {[null, ...JENIS_TERAPI].map((j) => (
            <Button key={j ?? "semua"} type="button" size="xs" variant="ghost" aria-pressed={saring === j}
              onClick={() => setSaring(j)}
              className={cn(SENTUH, "text-slate-600 aria-pressed:bg-teal-50 aria-pressed:text-teal-900 aria-pressed:ring-1 aria-pressed:ring-teal-600 aria-pressed:ring-inset")}>
              {j ? JENIS_UI[j].baru : "Semua"}
            </Button>
          ))}
        </div>
      </div>

      {galat && !dialog && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-xs font-medium text-red-800">{galat}</p>
          <Button type="button" variant="ghost" size="xs" className="text-red-700" onClick={() => setGalat(null)}>Tutup</Button>
        </div>
      )}

      {tampil.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-slate-300 bg-white py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Syringe aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{lihat === "aktif" ? "Belum ada terapi aktif" : "Belum ada riwayat terapi"}</EmptyTitle>
            <EmptyDescription className="text-xs">
              {lihat === "aktif" && bolehBuat ? "Buat instruksi cairan infus, oksigen, atau transfusi dari tombol di atas." : "Terapi yang selesai atau dihentikan tampil di sini."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-3 @4xl:grid-cols-2">
          {tampil.map((t) => (
            <TerapiKartu
              key={t.id}
              t={t}
              kini={kini}
              bolehCatat={bolehCatat}
              bolehHapus={bolehHapus}
              onCatat={(jenis) => setDialog({ k: "catat", t, jenis })}
              onAkhiri={() => setDialog({ k: "akhiri", t })}
              onHapus={() => setDialog({ k: "hapus", t })}
              onHapusCatatan={(c) => setDialog({ k: "hapusCatatan", t, c })}
            />
          ))}
        </div>
      )}

      {dialog?.k === "instruksi" && (
        <InstruksiDialog
          key={dialog.jenis}
          jenis={dialog.jenis}
          isDokter={isDokter}
          daftarDokter={daftarDokter}
          namaLogin={session?.namaTampil ?? "—"}
          busy={busy}
          galatServer={galat}
          onClose={tutup}
          onSubmit={(i) => void run(() => buatTerapi(kunjunganId, i), "Instruksi terapi disimpan")}
        />
      )}
      {dialog?.k === "catat" && (
        <CatatDialog
          key={`${dialog.t.id}-${dialog.jenis}`}
          t={segar(dialog.t)}
          jenis={dialog.jenis}
          busy={busy}
          galatServer={galat}
          onClose={tutup}
          onSubmit={(i) => void run(() => catatTerapi(kunjunganId, dialog.t.id, i), "Catatan terapi disimpan")}
        />
      )}
      {dialog?.k === "akhiri" && (
        <AkhiriDialog
          t={segar(dialog.t)}
          isDokter={isDokter}
          daftarDokter={daftarDokter}
          busy={busy}
          galatServer={galat}
          onClose={tutup}
          onSubmit={(i) => void run(() => akhiriTerapi(kunjunganId, dialog.t.id, i), i.status === "Selesai" ? "Terapi selesai" : "Terapi dihentikan")}
        />
      )}
      {dialog?.k === "hapus" && (
        <HapusDialog
          judul="Hapus instruksi terapi?"
          keterangan={`${ringkasInstruksi(dialog.t).judul} — belum ada catatan pelaksanaan.`}
          busy={busy}
          galatServer={galat}
          onClose={tutup}
          onHapus={(alasan) => void run(() => hapusTerapi(kunjunganId, dialog.t.id, { alasan }), "Instruksi terapi dihapus")}
        />
      )}
      {dialog?.k === "hapusCatatan" && (
        <HapusDialog
          judul="Hapus catatan terakhir?"
          keterangan="Status pemberian dihitung ulang dari catatan yang tersisa."
          busy={busy}
          galatServer={galat}
          onClose={tutup}
          onHapus={(alasan) => void run(() => hapusCatatanTerapi(kunjunganId, dialog.t.id, dialog.c.id, { alasan }), "Catatan terapi dihapus")}
        />
      )}
    </div>
  );
}
