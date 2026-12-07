"use client";

// Tab "Ventilator" — SATU komponen bersama rekam medis IGD & Rawat Inap (EG-10). Log pemakaian ventilator
// per kunjungan: mulai → selesai (sekali) → koreksi/hapus beralasan. Jam ventilasi INVASIF dikirim ke
// E-Klaim (`ventilator{…}` + `ventilator_hour`) dan dipakai pra-cek kode 96.71/96.72 di kesiapan klaim.
// Durasi berjalan diperbarui tiap menit. Pasien demo (id non-UUID) → hanya keterangan.

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Info, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCan } from "@/components/auth/Can";
import { toast } from "@/lib/ui/toastStore";
import {
  getVentilasi, hapusVentilasi, koreksiVentilasi, mulaiVentilasi, selesaiVentilasi,
  type VentilasiDTO, type VentilasiStateDTO,
} from "@/lib/api/ventilasi/ventilasi";
import { HapusDialog, KoreksiDialog } from "./AksiVentilasiDialog";
import { BerjalanKartu } from "./BerjalanKartu";
import { MulaiVentilasiForm } from "./MulaiVentilasiForm";
import { RiwayatVentilasi } from "./RiwayatVentilasi";
import { SENTUH, UUID_RE, errMsg, ringkasKunjungan } from "./ventilatorUi";

/** Jam sekarang, diperbarui tiap menit (durasi berjalan). */
function useKini(aktif: boolean): Date {
  const [kini, setKini] = useState(() => new Date());
  useEffect(() => {
    if (!aktif) return;
    const t = window.setInterval(() => setKini(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, [aktif]);
  return kini;
}

export default function VentilatorTab({ kunjunganId, unitLabel }: { kunjunganId: string; unitLabel: string }) {
  const isDb = UUID_RE.test(kunjunganId);
  const can = useCan();
  const [state, setState] = useState<VentilasiStateDTO | null>(null);
  const [loading, setLoading] = useState(isDb);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [koreksi, setKoreksi] = useState<VentilasiDTO | null>(null);
  const [hapus, setHapus] = useState<VentilasiDTO | null>(null);
  const [formKey, setFormKey] = useState(0);
  const berjalan = state?.items.find((v) => !v.selesaiAt) ?? null;
  const kini = useKini(berjalan !== null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      setState(await getVentilasi(kunjunganId, signal));
      setLoadError(null);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setLoadError(errMsg(e, "Gagal memuat catatan ventilator"));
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

  const run = async (fn: () => Promise<unknown>, judul: string, pesan?: string): Promise<boolean> => {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      toast.success(judul, pesan);
      await load();
      return true;
    } catch (e) {
      setActionError(errMsg(e, "Aksi ventilator gagal"));
      await load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!isDb) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">
        <Info className="mt-0.5 size-5 shrink-0 text-sky-600" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-slate-800">Catatan ventilator</p>
          <p className="mt-0.5 text-xs">Tersedia untuk kunjungan {unitLabel} yang tercatat di database (bukan pasien demo).</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-12 text-xs text-slate-500">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Memuat catatan ventilator…
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
        <AlertTriangle className="size-5 shrink-0 text-rose-600" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-xs font-medium text-rose-800">{loadError ?? "Catatan ventilator tidak tersedia"}</p>
        <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => { setLoading(true); void load(); }}>
          <RefreshCw aria-hidden="true" /> Coba lagi
        </Button>
      </div>
    );
  }

  const dilayani = state.kunjunganStatus === "InService";
  const bolehTambah = can("clinical.keperawatan", "create");
  const bolehUbah = can("clinical.keperawatan", "update");
  const bolehHapus = can("clinical.keperawatan", "delete");
  const ringkas = ringkasKunjungan(state.items, kini, state.kunjunganSelesaiAt);

  return (
    <div className="@container flex flex-col gap-5">
      <header>
        <h2 className="text-base font-semibold text-slate-900">Ventilator</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Catat mulai dan selesai pemakaian ventilator. Jam ventilasi invasif dipakai klaim E-Klaim (jam ventilator, kode 96.71/96.72).
        </p>
      </header>

      {actionError && !koreksi && !hapus && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-xs font-medium text-rose-800">{actionError}</p>
          <button type="button" onClick={() => setActionError(null)} className="text-[11px] font-semibold text-rose-700 hover:underline">Tutup</button>
        </div>
      )}

      <div className="grid gap-5 @4xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @4xl:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {berjalan ? (
            <BerjalanKartu
              key={berjalan.id}
              v={berjalan}
              kini={kini}
              busy={busy}
              canAct={bolehUbah}
              onSelesai={(i) => void run(() => selesaiVentilasi(kunjunganId, berjalan.id, i), "Ventilator dicatat selesai")}
            />
          ) : dilayani && bolehTambah ? (
            <MulaiVentilasiForm
              key={formKey}
              busy={busy}
              onSubmit={(i) =>
                void run(() => mulaiVentilasi(kunjunganId, i), "Ventilator dicatat mulai").then((ok) => ok && setFormKey((k) => k + 1))
              }
            />
          ) : (
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-600 ring-1 ring-inset ring-slate-200">
              <Info className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
              {dilayani
                ? "Akun Anda tidak berizin mencatat ventilator."
                : "Mulai ventilator hanya untuk pasien yang sedang dilayani. Catatan yang ada tetap bisa dikoreksi selama rekam medis belum dikunci."}
            </p>
          )}
        </div>

        <RiwayatVentilasi
          items={state.items}
          ringkas={ringkas}
          kini={kini}
          canEdit={bolehUbah || bolehHapus}
          onKoreksi={setKoreksi}
          onHapus={setHapus}
        />
      </div>

      {koreksi && (
        <KoreksiDialog
          key={koreksi.id}
          v={koreksi}
          busy={busy}
          galatServer={actionError}
          onClose={() => { setKoreksi(null); setActionError(null); }}
          onSave={(i) =>
            void run(() => koreksiVentilasi(kunjunganId, koreksi.id, i), "Catatan ventilator dikoreksi").then((ok) => ok && setKoreksi(null))
          }
        />
      )}
      {hapus && (
        <HapusDialog
          key={hapus.id}
          v={hapus}
          busy={busy}
          galatServer={actionError}
          onClose={() => { setHapus(null); setActionError(null); }}
          onHapus={(alasan) =>
            void run(() => hapusVentilasi(kunjunganId, hapus.id, { alasan }), "Catatan ventilator dihapus").then((ok) => ok && setHapus(null))
          }
        />
      )}
    </div>
  );
}
