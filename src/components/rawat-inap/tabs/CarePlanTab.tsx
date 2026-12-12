"use client";

// Tab Rencana Asuhan Terintegrasi (RAT) — STARKES KMK 1596/2024 PAP 1.1–1.2.
// Problem-oriented & goal-centric: MASALAH aktif (diambil dari Diagnosa / Asuhan Keperawatan
// agar tak ditulis ulang) → SASARAN terukur per PPA (indikator · batas waktu · intervensi SIKI ·
// capaian · evaluasi) → verifikasi DPJP HARIAN. DB-wired (medicalrecord.CarePlanMasalah/Goal via
// /kunjungan/:id/care-plan, gate clinical.careplan). Pasien contoh (non-UUID) = state lokal.
// Komponen shadcn: Button · Dialog · DropdownMenu · Collapsible · RadioGroup · Switch · Skeleton.

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, Plus, ShieldCheck } from "lucide-react";
import type { RawatInapPatientDetail } from "@/lib/data";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/ui/toastStore";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import {
  getCarePlan, createMasalah, updateMasalah, deleteMasalah, createGoal, updateGoal, deleteGoal,
} from "@/lib/api/carePlan/carePlan";
import { Segmen } from "../riUi";
import MasalahCard from "./carePlan/MasalahCard";
import MasalahDialog from "./carePlan/MasalahDialog";
import SasaranDialog from "./carePlan/SasaranDialog";
import RingkasanRencana from "./carePlan/RingkasanRencana";
import { KonfirmasiHapus } from "./carePlan/carePlanUi";
import {
  PPA_DEFS, kepatuhan24, localGoal, localMasalah, perluVerifikasi, ppaDariPeran, ringkasan, urutkanMasalah,
  type CarePlanGoalDTO, type CarePlanMasalahDTO, type GoalInput, type GoalStatusDTO, type MasalahInput, type MasalahStatusDTO, type PpaDTO,
} from "./carePlan/carePlanShared";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SaringStatus = MasalahStatusDTO | "Semua";
type DlgMasalah = { awal?: CarePlanMasalahDTO } | null;
type DlgSasaran = { masalah: CarePlanMasalahDTO; awal?: CarePlanGoalDTO } | null;
type DlgHapus = { masalah: CarePlanMasalahDTO; goal?: CarePlanGoalDTO } | null;

export default function CarePlanTab({ patient }: { patient: RawatInapPatientDetail }) {
  const kunjunganId = patient.id;
  const persisted = UUID_RE.test(kunjunganId);

  const { session, can } = useSession();
  const canVerify = !!session && (session.isSuperuser || session.roles.includes("Dokter"));
  const bisaUbah = !persisted || can("clinical.careplan", "update");
  const pencatat = session?.namaTampil ?? "Petugas";
  const ppaBawaan = ppaDariPeran(session?.roles);

  const [list, setList] = useState<CarePlanMasalahDTO[]>([]);
  const [memuat, setMemuat] = useState(persisted);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [saringStatus, setSaringStatus] = useState<SaringStatus>("Aktif");
  const [saringPpa, setSaringPpa] = useState<PpaDTO | "Semua">("Semua");
  const [dlgMasalah, setDlgMasalah] = useState<DlgMasalah>(null);
  const [dlgSasaran, setDlgSasaran] = useState<DlgSasaran>(null);
  const [dlgHapus, setDlgHapus] = useState<DlgHapus>(null);

  // Jam berjalan (jatuh tempo, verifikasi > 24 jam) — diperbarui tiap menit.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const muat = useCallback((signal?: AbortSignal) => {
    if (!persisted) return;
    setMemuat(true);
    setGalatMuat(null);
    getCarePlan(kunjunganId, signal)
      .then((rows) => { setList(rows); setNow(Date.now()); })
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setGalatMuat(pesanGalat(e));
      })
      .finally(() => { if (!signal?.aborted) setMemuat(false); });
  }, [kunjunganId, persisted]);

  useEffect(() => {
    const ac = new AbortController();
    const t = setTimeout(() => muat(ac.signal), 0);
    return () => { clearTimeout(t); ac.abort(); };
  }, [muat]);

  // ── Mutasi: persisted → API (server truth); contoh → state lokal ─────────────
  async function jalankan<T>(kunci: string, fn: () => Promise<T>, gagal: string): Promise<T | undefined> {
    setSibuk(kunci);
    try { return await fn(); }
    catch (e) { toast.error(gagal, pesanGalat(e)); return undefined; }
    finally { setSibuk(null); setNow(Date.now()); }
  }
  const ganti = (dto: CarePlanMasalahDTO) => setList((l) => l.map((m) => (m.id === dto.id ? dto : m)));
  const ubahLokal = (id: string, fn: (m: CarePlanMasalahDTO) => CarePlanMasalahDTO) =>
    setList((l) => l.map((m) => (m.id === id ? fn(m) : m)));

  async function simpanMasalah(input: MasalahInput, awal?: CarePlanMasalahDTO): Promise<boolean> {
    if (!persisted) {
      if (awal) {
        ubahLokal(awal.id, (m) => ({
          ...m, masalah: input.masalah, sumber: input.sumber ?? m.sumber,
          refKode: input.refKode ?? "", fase: input.fase ?? "", prioritas: input.prioritas ?? "",
        }));
      }
      else setList((l) => [...l, localMasalah(input, pencatat)]);
      return true;
    }
    if (awal) {
      const patch = {
        masalah: input.masalah, sumber: input.sumber, refKode: input.refKode ?? "",
        fase: input.fase ?? null, prioritas: input.prioritas ?? null,
      };
      const dto = await jalankan(awal.id, () => updateMasalah(kunjunganId, awal.id, patch), "Gagal mengubah masalah");
      if (dto) { ganti(dto); toast.success("Masalah diperbarui"); }
      return !!dto;
    }
    const dto = await jalankan("baru", () => createMasalah(kunjunganId, input), "Gagal menambah masalah");
    if (dto) {
      setList((l) => [...l, dto]);
      setSaringStatus("Aktif");
      toast.success("Masalah ditambahkan", dto.goals.length ? `${dto.goals.length} sasaran ikut ditambahkan.` : "Tambahkan sasaran terukur per PPA.");
    }
    return !!dto;
  }

  async function simpanSasaran(m: CarePlanMasalahDTO, input: GoalInput, awal?: CarePlanGoalDTO): Promise<boolean> {
    if (!persisted) {
      ubahLokal(m.id, (x) => ({
        ...x,
        goals: awal
          ? x.goals.map((g) => (g.id === awal.id ? { ...localGoal(input, g.pencatat), id: g.id, waktu: g.waktu } : g))
          : [...x.goals, localGoal(input, pencatat)],
      }));
      return true;
    }
    const dto = await jalankan(
      m.id,
      () => (awal ? updateGoal(kunjunganId, m.id, awal.id, input) : createGoal(kunjunganId, m.id, input)),
      awal ? "Gagal mengubah sasaran" : "Gagal menambah sasaran",
    );
    if (dto) ganti(dto);
    return !!dto;
  }

  async function capaian(m: CarePlanMasalahDTO, goalId: string, status: GoalStatusDTO) {
    if (!persisted) { ubahLokal(m.id, (x) => ({ ...x, goals: x.goals.map((g) => (g.id === goalId ? { ...g, status } : g)) })); return; }
    const dto = await jalankan(m.id, () => updateGoal(kunjunganId, m.id, goalId, { status }), "Gagal mengubah capaian");
    if (dto) ganti(dto);
  }

  async function setStatus(m: CarePlanMasalahDTO, status: MasalahStatusDTO) {
    if (!persisted) { ubahLokal(m.id, (x) => ({ ...x, status })); return; }
    const dto = await jalankan(m.id, () => updateMasalah(kunjunganId, m.id, { status }), "Gagal mengubah status masalah");
    if (dto) ganti(dto);
  }

  async function verifikasi(m: CarePlanMasalahDTO, verified: boolean): Promise<boolean> {
    if (!persisted) {
      const iso = new Date().toISOString();
      ubahLokal(m.id, (x) => ({ ...x, verified, verifiedBy: verified ? pencatat : "", verifiedAt: verified ? iso : "" }));
      return true;
    }
    const dto = await jalankan(m.id, () => updateMasalah(kunjunganId, m.id, { verified }), "Gagal memverifikasi");
    if (dto) ganti(dto);
    return !!dto;
  }

  async function verifikasiSemua() {
    const target = list.filter((m) => perluVerifikasi(m, now));
    let ok = 0;
    for (const m of target) if (await verifikasi(m, true)) ok++;
    if (ok) toast.success("Verifikasi DPJP tersimpan", `${ok} masalah diverifikasi hari ini.`);
  }

  async function hapus(d: NonNullable<DlgHapus>): Promise<boolean> {
    const { masalah: m, goal } = d;
    if (!persisted) {
      if (goal) ubahLokal(m.id, (x) => ({ ...x, goals: x.goals.filter((g) => g.id !== goal.id) }));
      else setList((l) => l.filter((x) => x.id !== m.id));
      return true;
    }
    if (goal) {
      const dto = await jalankan(m.id, () => deleteGoal(kunjunganId, m.id, goal.id), "Gagal menghapus sasaran");
      if (dto) ganti(dto);
      return !!dto;
    }
    const ok = await jalankan(m.id, async () => { await deleteMasalah(kunjunganId, m.id); return true; }, "Gagal menghapus masalah");
    if (ok) setList((l) => l.filter((x) => x.id !== m.id));
    return !!ok;
  }

  // ── Turunan tampilan ────────────────────────────────────────────────────────
  const r = useMemo(() => ringkasan(list, now), [list, now]);
  const kepatuhan = useMemo(() => (persisted ? kepatuhan24(patient.admitDate, list, now) : null), [persisted, patient.admitDate, list, now]);
  const jumlah = useMemo(() => ({
    Aktif: list.filter((m) => m.status === "Aktif").length,
    Teratasi: list.filter((m) => m.status === "Teratasi").length,
    Batal: list.filter((m) => m.status === "Batal").length,
    Semua: list.length,
  }), [list]);
  const ppaAda = useMemo(() => PPA_DEFS.filter((p) => list.some((m) => m.goals.some((g) => g.ppa === p.value))), [list]);
  const tampil = useMemo(
    () => urutkanMasalah(saringStatus === "Semua" ? list : list.filter((m) => m.status === saringStatus)),
    [list, saringStatus],
  );
  const kodeTerpakai = useMemo(() => new Set(list.filter((m) => m.status !== "Batal" && m.refKode).map((m) => m.refKode)), [list]);

  if (memuat && list.length === 0) {
    return (
      <div className="grid gap-3" aria-busy="true">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
        <Skeleton className="h-40" />
      </div>
    );
  }

  return (
    <div data-accent="emerald" className="@container grid gap-4">
      {galatMuat && (
        <GalatSederhana judul="Rencana asuhan gagal dimuat" pesan={galatMuat} onUlang={() => muat()} />
      )}
      {galatMuat && list.length === 0 ? null : (
      <>

      <RingkasanRencana r={r} kepatuhan={kepatuhan} />

      {!persisted && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Pasien contoh — perubahan tidak disimpan.</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Segmen<SaringStatus>
          label="Saring status masalah"
          value={saringStatus}
          onChange={setSaringStatus}
          opsi={[
            { value: "Aktif", label: "Aktif", n: jumlah.Aktif },
            { value: "Teratasi", label: "Teratasi", n: jumlah.Teratasi },
            { value: "Batal", label: "Dibatalkan", n: jumlah.Batal },
            { value: "Semua", label: "Semua", n: jumlah.Semua },
          ]}
        />
        {ppaAda.length > 1 && (
          <Segmen<PpaDTO | "Semua">
            label="Saring PPA"
            value={saringPpa}
            onChange={setSaringPpa}
            opsi={[{ value: "Semua", label: "Semua PPA" }, ...ppaAda.map((p) => ({ value: p.value, label: p.label, dot: p.dot }))]}
          />
        )}
        <div className="ml-auto flex items-center gap-2">
          {canVerify && bisaUbah && r.verifikasi > 0 && (
            <Button size="xs" variant="outline" disabled={sibuk !== null} onClick={verifikasiSemua}>
              <ShieldCheck /> Verifikasi semua ({r.verifikasi})
            </Button>
          )}
          {bisaUbah && (
            <Button size="xs" disabled={sibuk !== null} onClick={() => setDlgMasalah({})}>
              <Plus /> Tambah masalah
            </Button>
          )}
        </div>
      </div>

      {tampil.length > 0 ? (
        <div className="grid gap-3">
          {tampil.map((m) => (
            <MasalahCard
              key={m.id}
              masalah={m}
              now={now}
              saringPpa={saringPpa}
              canVerify={canVerify}
              bisaUbah={bisaUbah}
              sibuk={sibuk === m.id}
              aksi={{
                ubah: () => setDlgMasalah({ awal: m }),
                status: (s) => setStatus(m, s),
                hapus: () => setDlgHapus({ masalah: m }),
                verifikasi: (v) => { void verifikasi(m, v); },
                tambahSasaran: () => setDlgSasaran({ masalah: m }),
                ubahSasaran: (g) => setDlgSasaran({ masalah: m, awal: g }),
                hapusSasaran: (g) => setDlgHapus({ masalah: m, goal: g }),
                capaian: (goalId, s) => capaian(m, goalId, s),
              }}
            />
          ))}
        </div>
      ) : (
        <Empty className="rounded-xl border border-dashed border-slate-200 py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon"><ClipboardList /></EmptyMedia>
            <EmptyTitle className="text-sm">
              {list.length === 0 ? "Rencana asuhan belum disusun" : "Tidak ada masalah pada saringan ini"}
            </EmptyTitle>
            <EmptyDescription className="text-xs">
              {list.length === 0
                ? "Mulai dari diagnosa medis atau diagnosa keperawatan hasil asesmen awal, lalu tetapkan sasaran terukur tiap PPA."
                : "Ganti saringan status untuk melihat masalah lain."}
            </EmptyDescription>
          </EmptyHeader>
          {list.length === 0 && bisaUbah && (
            <Button size="xs" onClick={() => setDlgMasalah({})}><Plus /> Tambah masalah</Button>
          )}
        </Empty>
      )}
      </>
      )}

      <MasalahDialog
        open={dlgMasalah !== null}
        onOpenChange={(b) => { if (!b) setDlgMasalah(null); }}
        kunjunganId={kunjunganId}
        persisted={persisted}
        awal={dlgMasalah?.awal}
        kodeTerpakai={kodeTerpakai}
        onSimpan={(input) => simpanMasalah(input, dlgMasalah?.awal)}
      />
      <SasaranDialog
        open={dlgSasaran !== null}
        onOpenChange={(b) => { if (!b) setDlgSasaran(null); }}
        masalah={dlgSasaran?.masalah.masalah ?? ""}
        awal={dlgSasaran?.awal}
        ppaBawaan={ppaBawaan}
        onSimpan={(input) => (dlgSasaran ? simpanSasaran(dlgSasaran.masalah, input, dlgSasaran.awal) : Promise.resolve(false))}
      />
      <KonfirmasiHapus
        open={dlgHapus !== null}
        onOpenChange={(b) => { if (!b) setDlgHapus(null); }}
        judul={dlgHapus?.goal ? "Hapus sasaran?" : "Hapus masalah?"}
        deskripsi={dlgHapus?.goal
          ? "Hapus hanya untuk salah input. Sasaran yang tidak lagi relevan sebaiknya dievaluasi atau diubah capaiannya."
          : "Hapus hanya untuk salah input — masalah beserta seluruh sasarannya disembunyikan dari rencana. Masalah yang sudah selesai sebaiknya ditandai teratasi."}
        onHapus={() => (dlgHapus ? hapus(dlgHapus) : Promise.resolve(false))}
      />
    </div>
  );
}
