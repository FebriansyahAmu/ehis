"use client";

// Dasbor pasien registrasi (/ehis-registration/pasien/[id]) — shadcn, container query.
//   Bilah atas  · breadcrumb + tab pasien yang dibuka + "Buka pasien lain" (cari server).
//   Identitas   · nama, nomor penting, ALERGI disorot, Daftar kunjungan, kunjungan aktif, ubin
//                 ringkasan (membuka tab terkait).
//   Utama       · Tabs: Riwayat (perjalanan kunjungan) · Jadwal kontrol (API pasien) · Tagihan
//                 (proyeksi billing, tautan ke Billing) · Jaminan (penjamin + SEP terbaru).
//   Samping     · Profil (data diri, kontak, alamat, kontak darurat) + Ubah data (dialog → PATCH
//                 /patients/:id dengan penjaga versi).
// Data: pasien DB (UUID) — riwayat, tagihan, jadwal dimuat per pasien; nama DPJP & ruangan
// diresolusi dari master; SPRI dari worklist admisi. Pasien demo memakai data contoh.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { useSession } from "@/contexts/SessionContext";
import type { PatientMaster } from "@/lib/data";
import { listKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatient, type PatientDTO, type PatientListItemDTO } from "@/lib/api/patients";
import { getDokter } from "@/lib/api/dokter";
import { getTree } from "@/lib/api/ruangan";
import { consumeSpri, listSpri, type SpriDTO } from "@/lib/api/spri/spri";
import { listJadwalKontrolByPatient, type JadwalKontrolDTO } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import { listPatientBilling } from "@/lib/api/billing/projection";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { ApiError } from "@/lib/api/client";
import { localYmd } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { dtoToKunjunganRecord } from "./patient/kunjunganRiwayatApi";
import { dtoToBillingRecord } from "./patient/patientBillingApi";
import { dtoToPatientMaster } from "./pasien-list/pasienListApi";
import { parseIndoDate } from "./patient/config";
import { usePendaftaranAntrean } from "./patient/usePendaftaranAntrean";
import { DaftarKunjunganModal } from "./patient/modals/DaftarKunjunganModal";
import { batasDaftar } from "./patient/batasDaftar";
import { BilahPasien } from "./patient/dasbor/BilahPasien";
import { KartuIdentitas, type RingkasanDasbor } from "./patient/dasbor/KartuIdentitas";
import { KartuProfil } from "./patient/dasbor/KartuProfil";
import { PanelRiwayat } from "./patient/dasbor/PanelRiwayat";
import { PanelJadwal, type ItemJadwal, type StatusJadwal } from "./patient/dasbor/PanelJadwal";
import { PanelTagihan } from "./patient/dasbor/PanelTagihan";
import { PanelJaminan } from "./patient/dasbor/PanelJaminan";
import { UbahDataDialog } from "./patient/dasbor/UbahDataDialog";
import { UUID_RE, fmtTanggal, idTabPasien, kunjunganAktif, type TabDasbor } from "./patient/dasbor/dasborShared";

const TRIGGER = cn(
  "h-8 flex-none gap-1.5 rounded-md px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  "data-[state=active]:text-emerald-800 after:border-b-2 after:border-emerald-600 after:bg-transparent",
  "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
);

function Hitung({ n, nada = "slate" }: { n: number; nada?: "slate" | "rose" | "emerald" }) {
  if (!n) return null;
  return (
    <span
      className={cn(
        "rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
        nada === "rose" ? "bg-rose-100 text-rose-800" : nada === "emerald" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600",
      )}
    >
      {n}
    </span>
  );
}

/** Status jadwal dari tanggal kalender (YYYY-MM-DD) relatif hari ini. */
function statusTanggal(ymd: string, hariIni: string): StatusJadwal {
  return ymd === hariIni ? "hariIni" : ymd > hariIni ? "mendatang" : "lewat";
}

const DEMO_STATUS: Record<string, StatusJadwal> = { Selesai: "selesai", Batal: "batal", "Tidak Hadir": "tidakHadir" };

export default function PatientDashboard({ patient: init }: { patient: PatientMaster }) {
  const idDasar = useId();
  const panelId = `${idDasar}-panel`;
  const { can, loading: sesiMemuat } = useSession();

  // ── Tab pasien yang dibuka ──
  const [tabs, setTabs] = useState<PatientMaster[]>([init]);
  const [activeId, setActiveId] = useState(init.id);
  const patient = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const [tab, setTab] = useState<TabDasbor>("riwayat");

  const bukaPasien = (dto: PatientListItemDTO) => {
    if (!tabs.some((t) => t.id === dto.id)) setTabs((prev) => [...prev, dtoToPatientMaster(dto)]);
    setActiveId(dto.id);
  };
  const tutupTab = (id: string) => {
    if (tabs.length <= 1) return;
    const i = tabs.findIndex((t) => t.id === id);
    const sisa = tabs.filter((t) => t.id !== id);
    setTabs(sisa);
    if (activeId === id) setActiveId(sisa[Math.max(0, i - 1)].id);
  };

  // ── SPRI (worklist admisi) → keterangan SPRI di riwayat. Key kunjunganId IGD asal + riKunjunganId. ──
  const [spriByKunjungan, setSpriByKunjungan] = useState<Record<string, SpriDTO>>({});
  const loadSpri = useCallback(async (signal?: AbortSignal) => {
    try {
      const items = await listSpri({}, signal);
      const map: Record<string, SpriDTO> = {};
      for (const s of items) {
        map[s.kunjunganId] = s;
        if (s.riKunjunganId) map[s.riKunjunganId] = s;
      }
      setSpriByKunjungan(map);
    } catch {
      /* abort/gagal → tanpa keterangan SPRI */
    }
  }, []);
  useEffect(() => {
    const ac = new AbortController();
    void loadSpri(ac.signal);
    return () => ac.abort();
  }, [loadSpri]);

  // ── Deep-link Daftar Kunjungan (sekali saat mount) ──
  const searchParams = useSearchParams();
  const [daftarBuka, setDaftarBuka] = useState(false);
  const [ranapMode, setRanapMode] = useState(false);
  const [ranapSpriId, setRanapSpriId] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (searchParams.get("daftar") === "ranap") {
      setRanapMode(true);
      setRanapSpriId(searchParams.get("spri") ?? undefined);
      setDaftarBuka(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { antrean, memuatAntrean, tutupAntrean, pakaiAntrean } = usePendaftaranAntrean(searchParams.get("antrean"), init.id);
  const antreanPasien = antrean?.pasienId === patient.id ? antrean : null;

  // ── Riwayat kunjungan (DB). Tandai sudah dimuat SETELAH sukses (StrictMode meng-abort run-1). ──
  const fetchedRiwayat = useRef<Set<string>>(new Set());
  useEffect(() => {
    const pid = patient.id;
    if (!UUID_RE.test(pid) || fetchedRiwayat.current.has(pid)) return;
    const ac = new AbortController();
    listKunjungan({ patientId: pid, limit: 50 }, ac.signal)
      .then(({ items }) => {
        fetchedRiwayat.current.add(pid);
        const recs = items.map(dtoToKunjunganRecord);
        setTabs((prev) => prev.map((t) => (t.id === pid ? { ...t, riwayatKunjungan: recs } : t)));
      })
      .catch(() => { /* abort/gagal: boleh coba lagi */ });
    return () => ac.abort();
  }, [patient.id]);

  // ── Tagihan per kunjungan (proyeksi billing NYATA). Gagal/403 → kosong. ──
  const fetchedBilling = useRef<Set<string>>(new Set());
  useEffect(() => {
    const pid = patient.id;
    if (!UUID_RE.test(pid) || fetchedBilling.current.has(pid)) return;
    const ac = new AbortController();
    listPatientBilling(pid, ac.signal)
      .then((rows) => {
        fetchedBilling.current.add(pid);
        const bills = rows.map(dtoToBillingRecord);
        setTabs((prev) => prev.map((t) => (t.id === pid ? { ...t, billing: bills } : t)));
      })
      .catch(() => { /* abort/gagal: boleh coba lagi */ });
    return () => ac.abort();
  }, [patient.id]);

  // ── Jadwal kontrol (DB): GET /patients/:id/jadwal-kontrol. setState hanya di callback async. ──
  const [jadwalDb, setJadwalDb] = useState<Record<string, JadwalKontrolDTO[]>>({});
  const [jadwalGalat, setJadwalGalat] = useState<Record<string, string>>({});
  const [jadwalUlang, setJadwalUlang] = useState(0);
  useEffect(() => {
    const pid = patient.id;
    if (!UUID_RE.test(pid) || jadwalDb[pid] || jadwalGalat[pid]) return;
    const ac = new AbortController();
    listJadwalKontrolByPatient(pid, ac.signal)
      .then((rows) => setJadwalDb((m) => ({ ...m, [pid]: rows })))
      .catch((e) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) setJadwalGalat((m) => ({ ...m, [pid]: pesanGalat(e) }));
      });
    return () => ac.abort();
    // jadwalDb/jadwalGalat dibaca sebagai penjaga, bukan pemicu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id, jadwalUlang]);

  // ── Nama DPJP (master Dokter) untuk riwayat yang hanya membawa dpjpId — dedup global. ──
  const [dokterNama, setDokterNama] = useState<Record<string, string>>({});
  const resolvedDpjp = useRef<Set<string>>(new Set());
  useEffect(() => {
    const ids = Array.from(new Set(
      patient.riwayatKunjungan
        .map((k) => k.dpjpId)
        .filter((id): id is string => !!id && UUID_RE.test(id) && !resolvedDpjp.current.has(id)),
    ));
    if (ids.length === 0) return;
    const ac = new AbortController();
    ids.forEach((id) => resolvedDpjp.current.add(id));
    Promise.all(ids.map(async (id) => {
      try {
        const d = await getDokter(id, ac.signal);
        return [id, d.namaTampil] as const;
      } catch {
        resolvedDpjp.current.delete(id);
        return null;
      }
    })).then((pairs) => {
      const valid = pairs.filter((p): p is readonly [string, string] => p !== null);
      if (valid.length) setDokterNama((prev) => ({ ...prev, ...Object.fromEntries(valid) }));
    });
    return () => ac.abort();
  }, [patient.riwayatKunjungan]);

  // ── Nama ruangan (master Location) — tree sekali. ──
  const [ruanganNama, setRuanganNama] = useState<Record<string, string>>({});
  useEffect(() => {
    const ac = new AbortController();
    getTree(ac.signal)
      .then((nodes) => {
        const map: Record<string, string> = {};
        for (const n of nodes) if (n.type === "Location") map[n.id] = n.name;
        setRuanganNama(map);
      })
      .catch(() => { /* tanpa nama ruangan */ });
    return () => ac.abort();
  }, []);

  const tampil = useMemo<PatientMaster>(() => {
    if (!Object.keys(dokterNama).length && !Object.keys(ruanganNama).length) return patient;
    let berubah = false;
    const recs = patient.riwayatKunjungan.map((k) => {
      let n = k;
      if (k.dpjpId && k.dokter === "—" && dokterNama[k.dpjpId]) n = { ...n, dokter: dokterNama[k.dpjpId] };
      if (k.ruanganId && !k.ruangan && ruanganNama[k.ruanganId]) n = { ...n, ruangan: ruanganNama[k.ruanganId] };
      if (n !== k) berubah = true;
      return n;
    });
    return berubah ? { ...patient, riwayatKunjungan: recs } : patient;
  }, [patient, dokterNama, ruanganNama]);

  // ── Segarkan penjamin + riwayat sesudah daftar kunjungan ──
  async function segarkan(id: string) {
    if (!UUID_RE.test(id)) return;
    try {
      const [dto, list] = await Promise.all([getPatient(id), listKunjungan({ patientId: id, limit: 50 })]);
      const fresh = dtoToPatientMaster(dto);
      const recs = list.items.map(dtoToKunjunganRecord);
      setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, penjamin: fresh.penjamin, riwayatKunjungan: recs } : t)));
    } catch {
      /* pertahankan data lama */
    }
  }

  async function ranapTerdaftar(kunjungan: KunjunganDTO) {
    await segarkan(patient.id);
    if (!ranapSpriId) return;
    try {
      await consumeSpri(ranapSpriId, kunjungan.id);
      void loadSpri();
      toast.success("Admisi rawat inap dibuat", "SPRI ditandai dikonsumsi — keluar dari worklist admisi.");
    } catch (e) {
      toast.error("Gagal menautkan SPRI", e instanceof ApiError ? e.message : undefined);
    }
  }

  const ranapSpri = useMemo(
    () => (ranapSpriId ? Object.values(spriByKunjungan).find((s) => s.id === ranapSpriId) : undefined),
    [ranapSpriId, spriByKunjungan],
  );

  // ── Ubah data ──
  const [ubah, setUbah] = useState<"ubah" | "lengkapi" | null>(null);
  const tersimpan = (dto: PatientDTO) => {
    const baru = dtoToPatientMaster(dto);
    setTabs((prev) => prev.map((t) => (t.id === dto.id ? { ...baru, riwayatKunjungan: t.riwayatKunjungan, billing: t.billing, kasir: t.kasir } : t)));
  };

  // ── Turunan ──
  const isDb = UUID_RE.test(patient.id);
  const hariIni = localYmd(new Date());
  const jadwal = useMemo<ItemJadwal[]>(() => {
    if (isDb) {
      return [...(jadwalDb[patient.id] ?? [])]
        .sort((a, b) => urutJadwal(a.tanggal.slice(0, 10), b.tanggal.slice(0, 10), hariIni))
        .map((j) => ({
          key: j.id,
          tanggal: fmtTanggal(j.tanggal),
          poli: j.poliNama,
          dokter: j.dokterNama,
          noSurat: j.noReferensi,
          noSep: j.noSep || undefined,
          catatan: j.catatan || undefined,
          status: statusTanggal(j.tanggal.slice(0, 10), hariIni),
        }));
    }
    return tampil.riwayatKunjungan
      .filter((k) => k.jadwalKontrol)
      .map((k) => {
        const j = k.jadwalKontrol!;
        const ymd = localYmd(parseIndoDate(j.tanggal));
        const item: ItemJadwal = {
          key: `${k.noKunjungan}-${j.tanggal}`,
          tanggal: j.tanggal,
          jam: j.jam,
          poli: j.poli ?? j.unit,
          dokter: j.dokter,
          catatan: j.keterangan,
          status: DEMO_STATUS[j.status] ?? statusTanggal(ymd, hariIni),
        };
        return { ymd, item };
      })
      .sort((a, b) => urutJadwal(a.ymd, b.ymd, hariIni))
      .map((x) => x.item);
  }, [isDb, jadwalDb, patient.id, tampil.riwayatKunjungan, hariIni]);

  const ringkas = useMemo<RingkasanDasbor>(() => {
    const atas = jadwal.filter((j) => j.status === "hariIni" || j.status === "mendatang");
    const belum = tampil.billing.filter((b) => b.status !== "Lunas" && b.totalBiaya > b.dibayar);
    return {
      jadwalMendatang: atas.length,
      jadwalBerikut: atas[0]?.tanggal ?? null,
      tagihanSisa: belum.reduce((s, b) => s + (b.totalBiaya - b.dibayar), 0),
      tagihanBelumLunas: belum.length,
    };
  }, [jadwal, tampil.billing]);

  const bolehDaftar = !sesiMemuat && !can("registration.kunjungan", "create")
    ? "Akun Anda tidak berwenang mendaftarkan kunjungan."
    : memuatAntrean && patient.id === init.id ? "Menunggu data nomor antrean." : null;
  const alasanUbah = !isDb
    ? "Pasien demo — data contoh tidak tersimpan di server."
    : !sesiMemuat && !can("registration.pasien", "update") ? "Akun Anda tidak berwenang mengubah data pasien." : null;
  const lengkapi = alasanUbah === null ? () => setUbah("lengkapi") : undefined;

  const pilihTab = (t: TabDasbor) => {
    setTab(t);
    document.getElementById(panelId)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-foreground">
      <BilahPasien tabs={tabs} aktifId={activeId} onPilih={setActiveId} onTutup={tutupTab} onBuka={bukaPasien} />

      <main className="@container relative min-h-0 flex-1 overflow-y-auto">
        <div
          role="tabpanel"
          aria-labelledby={idTabPasien(patient.id)}
          data-accent="emerald"
          className="flex w-full flex-col gap-4 p-4 sm:p-6"
        >
          <KartuIdentitas
            patient={tampil}
            ringkas={ringkas}
            tab={tab}
            onTab={pilihTab}
            panelId={panelId}
            onDaftar={() => setDaftarBuka(true)}
            bolehDaftar={bolehDaftar}
            onLengkapi={lengkapi}
          />

          <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,1fr)_21rem] @7xl:grid-cols-[minmax(0,1fr)_24rem]">
            <section id={panelId} aria-label="Aktivitas pasien" className="min-w-0 scroll-mt-4">
              <Card className={cn(KARTU, "@container gap-0 rounded-xl shadow-xs")}>
                <Tabs value={tab} onValueChange={(v) => setTab(v as TabDasbor)} className="gap-0">
                  <div className="overflow-x-auto border-b border-slate-100 px-4 [scrollbar-width:none]">
                    <TabsList variant="line" aria-label="Aktivitas pasien" className="h-auto w-max gap-1 p-0 py-1.5">
                      <TabsTrigger value="riwayat" className={TRIGGER}>
                        Riwayat <Hitung n={tampil.riwayatKunjungan.length} />
                      </TabsTrigger>
                      <TabsTrigger value="jadwal" className={TRIGGER}>
                        Jadwal kontrol <Hitung n={ringkas.jadwalMendatang} nada="emerald" />
                      </TabsTrigger>
                      <TabsTrigger value="tagihan" className={TRIGGER}>
                        Tagihan <Hitung n={ringkas.tagihanBelumLunas} nada="rose" />
                      </TabsTrigger>
                      <TabsTrigger value="jaminan" className={TRIGGER}>
                        Jaminan
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  <div className="p-4">
                    <TabsContent value="riwayat">
                      <PanelRiwayat idDasar={idDasar} kunjungan={tampil.riwayatKunjungan} spriByKunjungan={spriByKunjungan} />
                    </TabsContent>
                    <TabsContent value="jadwal">
                      <PanelJadwal
                        items={jadwal}
                        memuat={isDb && !jadwalDb[patient.id] && !jadwalGalat[patient.id]}
                        galat={isDb ? jadwalGalat[patient.id] ?? null : null}
                        onUlang={() => {
                          setJadwalGalat((m) => {
                            const n = { ...m };
                            delete n[patient.id];
                            return n;
                          });
                          setJadwalUlang((n) => n + 1);
                        }}
                        demo={!isDb}
                      />
                    </TabsContent>
                    <TabsContent value="tagihan">
                      <PanelTagihan tagihan={tampil.billing} kunjungan={tampil.riwayatKunjungan} />
                    </TabsContent>
                    <TabsContent value="jaminan">
                      <PanelJaminan patient={tampil} />
                    </TabsContent>
                  </div>
                </Tabs>
              </Card>
            </section>

            <aside aria-label="Profil pasien" className="min-w-0">
              <KartuProfil patient={tampil} onUbah={() => setUbah("ubah")} alasanTakBisaUbah={alasanUbah} />
            </aside>
          </div>
        </div>
      </main>

      {isDb && (
        <UbahDataDialog
          open={ubah !== null}
          onOpenChange={(buka) => setUbah(buka ? "ubah" : null)}
          patientId={patient.id}
          lengkapi={ubah === "lengkapi"}
          onTersimpan={tersimpan}
        />
      )}

      {(daftarBuka || antreanPasien?.terbuka) && (
        <DaftarKunjunganModal
          patient={patient}
          onLengkapi={lengkapi}
          kodebooking={ranapMode ? undefined : antreanPasien?.kodebooking}
          batas={ranapMode || antreanPasien ? undefined : batasDaftar(kunjunganAktif(patient))}
          initial={ranapMode ? { unit: "Rawat Inap", caraMasuk: "Dari IGD" } : antreanPasien?.initial}
          spriDpjp={
            ranapMode && ranapSpri
              ? {
                  nama: ranapSpri.dpjpNama,
                  smf: ranapSpri.smfSpesialistik,
                  noReferensi: ranapSpri.noReferensi,
                  diagKode: ranapSpri.diagAwalKode,
                  diagNama: ranapSpri.diagAwalNama,
                }
              : undefined
          }
          onClose={() => {
            setDaftarBuka(false);
            tutupAntrean();
            setRanapMode(false);
            setRanapSpriId(undefined);
          }}
          onRegistered={
            ranapMode
              ? ranapTerdaftar
              : () => {
                  pakaiAntrean();
                  return segarkan(patient.id);
                }
          }
        />
      )}
    </div>
  );
}

/** Mendatang (termasuk hari ini) dulu — terdekat lebih awal; sesudahnya yang lewat — terbaru dulu. */
function urutJadwal(a: string, b: string, hariIni: string): number {
  const aAtas = a >= hariIni;
  const bAtas = b >= hariIni;
  if (aAtas !== bAtas) return aAtas ? -1 : 1;
  return aAtas ? a.localeCompare(b) : b.localeCompare(a);
}
