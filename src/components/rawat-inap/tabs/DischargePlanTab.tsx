"use client";

// Tab Discharge Planning (Perencanaan Pemulangan Pasien / P3) — Rawat Inap.
// Format mengikuti STARKES (KMK HK.01.07/MENKES/1596/2024): P3 dimulai sejak pengkajian awal
// (PP 1 butir m, ≤ 24 jam), AKP 5 (kriteria pemulangan, rencana & instruksi tertulis, tindak
// lanjut), KE 3–6 (kesiapan belajar, edukasi + teach-back, edukasi lanjutan komunitas), PKPO 4
// (rekonsiliasi sebelum pulang) + skor risiko rawat ulang LACE.
// Batas dengan tab Pasien Pulang: tab ini = PERENCANAAN & kesiapan; Pasien Pulang = PELAKSANAAN
// (disposisi/kondisi keluar, ringkasan pulang AKP 5.1, obat & jadwal kontrol). Butir kesiapan yang
// sudah ada sumbernya DIBACA dari sana (useRmeOtomatis), tidak dicentang ulang.
// Persist: /kunjungan/:id/discharge/{asesmen,edukasi,checklist} (gate clinical.rekammedis).
// Pasien demo (non-UUID) = data lokal.

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpenCheck, ClipboardList, LayoutDashboard, ListChecks } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { RawatInapPatientDetail } from "@/lib/data";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import {
  addDischargeEdukasi, deleteDischargeEdukasi, getDischargeAsesmen, getDischargeChecklist,
  listDischargeEdukasi, saveDischargeAsesmen, saveDischargeChecklist, type DischargeEdukasiInput,
} from "@/lib/api/discharge/discharge";
import { BUTIR_MANUAL, TOPIK_EDUKASI, type Pemahaman } from "@/lib/discharge/katalogDischarge";
import {
  ASESMEN_KOSONG, checklistKosong, demoDP, dtoToAsesmen, dtoToChecklist, dtoToSesi, dtoToTopik, topikKosong,
  type Asesmen, type Checklist, type SesiEdukasi, type TopikEdukasi,
} from "../discharge/dischargeShared";
import { analisisDP, type SubDP, type TabLuar, type Tujuan } from "../discharge/analisisDP";
import { useRmeOtomatis } from "../discharge/useRmeOtomatis";
import { RingkasanDP } from "../discharge/RingkasanDP";
import { AsesmenDP } from "../discharge/AsesmenDP";
import { EdukasiDP } from "../discharge/EdukasiDP";
import { KesiapanDP } from "../discharge/KesiapanDP";
import { SesiEdukasiDialog, type DraftSesi } from "../discharge/SesiEdukasiDialog";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const pesanGalat = (e: unknown) => (e instanceof ApiError ? e.message : "Periksa koneksi lalu coba lagi");
const sama = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const SUB: { v: SubDP; label: string; Icon: IconComponent }[] = [
  { v: "ringkasan", label: "Ringkasan", Icon: LayoutDashboard },
  { v: "asesmen", label: "Skrining & asesmen", Icon: ClipboardList },
  { v: "edukasi", label: "Edukasi", Icon: BookOpenCheck },
  { v: "kesiapan", label: "Kesiapan pulang", Icon: ListChecks },
];

function profesiDariRole(roles: readonly string[]): string {
  if (roles.includes("Dokter")) return "Dokter";
  if (roles.includes("Apoteker")) return "Apoteker";
  if (roles.some((r) => /gizi|nutrision/i.test(r))) return "Ahli Gizi";
  if (roles.some((r) => /fisioterap/i.test(r))) return "Fisioterapis";
  return "Perawat";
}

interface Muat { asesmen: Asesmen; meta: { pencatat: string; updatedAt: string } | null; masukAt: string | null; pertamaAt: string | null; topik: TopikEdukasi[]; checklist: Checklist }

export default function DischargePlanTab({
  patient, onBukaTab,
}: {
  patient: RawatInapPatientDetail;
  /** Pindah ke tab rekam medis RI lain (Pasien Pulang / Rekonsiliasi / Resep). */
  onBukaTab?: (tab: TabLuar) => void;
}) {
  const kunjunganId = patient.id;
  const isPersisted = UUID_RE.test(kunjunganId);
  const { session, can } = useSession();
  const bisaUbah = !isPersisted || can("clinical.rekammedis", "create");
  const petugas = session?.namaTampil ?? "";

  const [sub, setSub] = useState<SubDP>("ringkasan");
  const [awal, setAwal] = useState<Muat | null>(() => {
    if (isPersisted) return null;
    const d = demoDP(patient.noRM);
    return {
      asesmen: d?.asesmen ?? ASESMEN_KOSONG, meta: null, masukAt: d?.masukAt ?? null, pertamaAt: d ? d.masukAt : null,
      topik: d?.topik ?? topikKosong(), checklist: d?.checklist ?? checklistKosong(),
    };
  });
  const [asesmen, setAsesmen] = useState<Asesmen>(() => awal?.asesmen ?? ASESMEN_KOSONG);
  const [checklist, setChecklist] = useState<Checklist>(() => awal?.checklist ?? checklistKosong());
  const [topik, setTopik] = useState<TopikEdukasi[]>(() => awal?.topik ?? topikKosong());
  const [galatMuat, setGalatMuat] = useState(false);
  const [versi, setVersi] = useState(0);
  const [sibukA, setSibukA] = useState(false);
  const [sibukC, setSibukC] = useState(false);
  const [dialog, setDialog] = useState<{ open: boolean; topikAwal: string[] }>({ open: false, topikAwal: [] });
  const [now, setNow] = useState(() => Date.now());

  const rme = useRmeOtomatis(kunjunganId, isPersisted);

  // Jam acuan (tenggat 24 jam / hari pulang) diperbarui tiap menit.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    const s = ac.signal;
    Promise.all([getDischargeAsesmen(kunjunganId, s), listDischargeEdukasi(kunjunganId, s), getDischargeChecklist(kunjunganId, s)])
      .then(([a, edu, ck]) => {
        const m: Muat = {
          asesmen: a.asesmen ? dtoToAsesmen(a.asesmen) : ASESMEN_KOSONG,
          meta: a.asesmen ? { pencatat: a.asesmen.pencatat, updatedAt: a.asesmen.updatedAt } : null,
          masukAt: a.masukAt, pertamaAt: a.pertamaAt,
          topik: dtoToTopik(edu),
          checklist: ck ? dtoToChecklist(ck) : checklistKosong(),
        };
        setAwal(m); setAsesmen(m.asesmen); setChecklist(m.checklist); setTopik(m.topik); setGalatMuat(false);
      })
      .catch((e) => {
        if (s.aborted) return;
        setGalatMuat(true);
        toast.error("Gagal memuat discharge planning", pesanGalat(e));
      });
    return () => ac.abort();
  }, [isPersisted, kunjunganId, versi]);

  const an = useMemo(() => analisisDP({
    asesmen, topik, checklist, rme, masukAt: awal?.masukAt ?? null, pertamaAt: awal?.pertamaAt ?? null, hariKe: patient.hariKe, now,
  }), [asesmen, topik, checklist, rme, awal, patient.hariKe, now]);

  const berubahA = !!awal && !sama(asesmen, awal.asesmen);
  const berubahC = !!awal && !sama({ m: checklist.manual, c: checklist.catatanKhusus }, { m: awal.checklist.manual, c: awal.checklist.catatanKhusus });

  const buka = useCallback((t: Tujuan) => {
    if ("sub" in t) setSub(t.sub);
    else onBukaTab?.(t.tab);
  }, [onBukaTab]);

  async function simpanAsesmen() {
    if (!awal || sibukA) return;
    if (!isPersisted) {
      setAwal({ ...awal, asesmen, meta: { pencatat: petugas || "Petugas", updatedAt: new Date().toISOString() }, pertamaAt: awal.pertamaAt ?? new Date().toISOString() });
      toast.success("Asesmen tersimpan", "Mode demo — tidak disimpan ke server");
      return;
    }
    setSibukA(true);
    try {
      const dto = await saveDischargeAsesmen(kunjunganId, asesmen);
      const a = dtoToAsesmen(dto);
      setAsesmen(a);
      setAwal((m) => (m ? { ...m, asesmen: a, meta: { pencatat: dto.pencatat, updatedAt: dto.updatedAt }, pertamaAt: m.pertamaAt ?? dto.updatedAt } : m));
      toast.success("Asesmen pemulangan tersimpan");
    } catch (e) {
      toast.error("Gagal menyimpan asesmen", pesanGalat(e));
    } finally {
      setSibukA(false);
    }
  }

  async function simpanChecklist() {
    if (!awal || sibukC) return;
    const items = [
      ...an.butir.map((b) => ({
        id: b.id,
        label: b.label,
        sublabel: b.sumber === "otomatis" ? `${b.ket} (otomatis dari rekam medis)` : (BUTIR_MANUAL.find((x) => x.id === b.id)?.ket ?? b.ket),
        required: b.wajib,
        confirmed: b.ok === true,
        catatan: b.sumber === "manual" ? (checklist.manual[b.id]?.catatan ?? "") : "",
      })),
      ...checklist.ekstra.map((x) => ({ id: x.id, label: x.label, sublabel: x.sublabel, required: false, confirmed: x.confirmed, catatan: x.catatan })),
    ];
    if (!isPersisted) {
      const c = { ...checklist, pencatat: petugas || "Petugas", updatedAt: new Date().toISOString() };
      setChecklist(c); setAwal({ ...awal, checklist: c });
      toast.success("Kesiapan pulang tersimpan", "Mode demo — tidak disimpan ke server");
      return;
    }
    setSibukC(true);
    try {
      const dto = await saveDischargeChecklist(kunjunganId, { items, catatanKhusus: checklist.catatanKhusus });
      const c = dtoToChecklist(dto);
      setChecklist(c);
      setAwal((m) => (m ? { ...m, checklist: c } : m));
      toast.success("Kesiapan pulang tersimpan");
    } catch (e) {
      toast.error("Gagal menyimpan kesiapan", pesanGalat(e));
    } finally {
      setSibukC(false);
    }
  }

  const tambahSesi = (topikId: string, s: SesiEdukasi) =>
    setTopik((list) => list.map((t) => (t.id === topikId ? { ...t, sesi: [s, ...t.sesi].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.createdAt.localeCompare(a.createdAt)) } : t)));

  async function catatSesi(d: DraftSesi & { pemahaman: Pemahaman }, topikIds: string[]): Promise<boolean> {
    if (!isPersisted) {
      for (const id of topikIds) {
        tambahSesi(id, { id: `demo-${id}-${Date.now()}`, ...d, petugas: petugas || "Petugas", createdAt: new Date().toISOString() });
      }
      toast.success("Sesi edukasi tercatat", "Mode demo — tidak disimpan ke server");
      return true;
    }
    const hasil = await Promise.allSettled(topikIds.map((id) => {
      const t = topik.find((x) => x.id === id) ?? TOPIK_EDUKASI.find((x) => x.id === id);
      return addDischargeEdukasi(kunjunganId, {
        topikId: id, topik: t?.topik ?? id, kategori: t?.kategori ?? "Lainnya",
        tanggal: d.tanggal,
        profesi: d.profesi as DischargeEdukasiInput["profesi"],
        metode: d.metode as DischargeEdukasiInput["metode"],
        penerima: d.penerima as DischargeEdukasiInput["penerima"],
        pemahaman: d.pemahaman, catatan: d.catatan,
      }).then((dto) => tambahSesi(id, dtoToSesi(dto)));
    }));
    const gagal = hasil.filter((h) => h.status === "rejected");
    if (gagal.length === 0) { toast.success(`Sesi edukasi tercatat (${topikIds.length} topik)`); return true; }
    toast.error(`${gagal.length} dari ${topikIds.length} topik gagal disimpan`, pesanGalat((gagal[0] as PromiseRejectedResult).reason));
    return gagal.length < topikIds.length;
  }

  async function hapusSesi(topikId: string, sesiId: string): Promise<boolean> {
    const buang = () => setTopik((list) => list.map((t) => (t.id === topikId ? { ...t, sesi: t.sesi.filter((s) => s.id !== sesiId) } : t)));
    if (!isPersisted) { buang(); return true; }
    try {
      await deleteDischargeEdukasi(kunjunganId, sesiId);
      buang();
      toast.success("Catatan edukasi dihapus");
      return true;
    } catch (e) {
      toast.error("Gagal menghapus catatan", pesanGalat(e));
      return false;
    }
  }

  const titik = (v: SubDP): boolean =>
    v === "asesmen" ? !an.skrining.selesai || an.tenggat.status === "lewat"
      : v === "edukasi" ? an.edukasi.perluUlang.length > 0
        : v === "kesiapan" ? an.hariLagi !== null && an.hariLagi <= 1 && an.wajibOk < an.wajibTotal : false;

  return (
    <div data-accent="teal" className="@container grid gap-4">
      <Tabs value={sub} onValueChange={(v) => setSub(v as SubDP)} className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200">
          <TabsList variant="line" className="h-9">
            {SUB.map(({ v, label, Icon }) => (
              <TabsTrigger key={v} value={v} className="gap-1.5 px-2.5 text-xs">
                <Icon className="size-3.5" aria-hidden="true" />{label}
                {awal && titik(v) && <><span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" /><span className="sr-only">(perlu perhatian)</span></>}
                {v === "asesmen" && berubahA && <span className="sr-only">(belum disimpan)</span>}
              </TabsTrigger>
            ))}
          </TabsList>
          {!isPersisted && <span className="mb-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800 ring-1 ring-amber-200">Mode demo</span>}
        </div>

        {!awal ? (
          galatMuat ? (
            <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              Discharge planning gagal dimuat.
              <Button size="xs" variant="outline" onClick={() => { setGalatMuat(false); setVersi((v) => v + 1); }}>Coba lagi</Button>
            </div>
          ) : (
            <div className="grid gap-3" aria-label="Memuat discharge planning">
              <Skeleton className="h-36 rounded-xl" />
              <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
              <Skeleton className="h-56 rounded-xl" />
            </div>
          )
        ) : (
          <>
            <TabsContent value="ringkasan">
              <RingkasanDP asesmen={asesmen} an={an} onBuka={buka} />
            </TabsContent>
            <TabsContent value="asesmen">
              <AsesmenDP
                asesmen={asesmen} an={an} umur={patient.age} asalIgd={rme.asalIgd}
                bisaUbah={bisaUbah} berubah={berubahA} sibuk={sibukA} meta={awal.meta}
                onChange={setAsesmen} onSimpan={() => void simpanAsesmen()}
              />
            </TabsContent>
            <TabsContent value="edukasi">
              <EdukasiDP
                topik={topik} an={an} kesiapan={asesmen.kesiapanBelajar} bisaCatat={bisaUbah}
                onCatat={(ids) => setDialog({ open: true, topikAwal: ids })}
                onHapus={hapusSesi}
                onKeAsesmen={() => setSub("asesmen")}
              />
            </TabsContent>
            <TabsContent value="kesiapan">
              <KesiapanDP
                an={an} checklist={checklist} muatRme={rme.muat} bisaUbah={bisaUbah} berubah={berubahC} sibuk={sibukC}
                onChange={setChecklist} onSimpan={() => void simpanChecklist()} onBuka={buka}
              />
            </TabsContent>
          </>
        )}
      </Tabs>

      <SesiEdukasiDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        topik={topik}
        topikAwal={dialog.topikAwal}
        profesiAwal={profesiDariRole(session?.roles ?? [])}
        petugas={petugas}
        hambatan={[...asesmen.kesiapanBelajar.hambatan, ...(asesmen.kesiapanBelajar.penerjemah ? ["perlu penerjemah"] : [])]}
        onSimpan={catatSesi}
      />
    </div>
  );
}
