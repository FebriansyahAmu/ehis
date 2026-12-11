"use client";

// Rujukan Keluar — orkestrator (unit-agnostic; IGD sekarang, RI/RJ bisa memakai ulang).
// Data: GET /kunjungan/:id/rujukan/konteks (jalur JKN/umum, SEP, peserta, dokter, diagnosa) + daftar
// surat terbit. Terbit → dialog konfirmasi → POST (server menyusun & mengirim payload V-Claim
// `Rujukan/2.0/insert` untuk JKN) → surat langsung bisa dicetak. Batal → DELETE (JKN: V-Claim delete).
// Draf isian bertahan antartab (memori modul, bukan storage). Pasien demo (non-UUID) → lokal.

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { AlertTriangle, ShieldCheck, Stethoscope } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import RujukanCetakModal from "@/components/rawat-jalan/tabs/disposisi/RujukanCetakModal";
import {
  createRujukan, deleteRujukan, getRujukanKonteks, listRujukan,
  type RujukanDetail, type RujukanEksternalDTO, type RujukanKonteksDTO,
} from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { FormRujukan, idField } from "./FormRujukan";
import { PanelRingkasan } from "./PanelRingkasan";
import { DaftarSuratTerbit } from "./DaftarSuratTerbit";
import { KonfirmasiBatal, KonfirmasiTerbit } from "./DialogRujukan";
import {
  MASA_BERLAKU_HARI, URUTAN_FIELD, isianAwal, periksa, tambahHari,
  type FieldRujukan, type IsianRujukan,
} from "./rujukanKeluarShared";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DRAF = new Map<string, IsianRujukan>();

/** Kunci galat server (nama field API) → field form. */
const PETA_GALAT: Record<string, FieldRujukan> = {
  tujuanRujukan: "tujuan",
  poliTujuan: "poli",
  jnsPelayanan: "jnsPelayanan",
  tglRujukan: "tglRujukan",
  tglRencanaKunjungan: "tglRencana",
  diagnosa: "diagKode",
};

type Muat = { status: "memuat" } | { status: "galat"; pesan: string } | { status: "siap"; konteks: RujukanKonteksDTO };

export interface RujukanKeluarPaneProps {
  kunjunganId: string;
  /** Konteks pengganti untuk pasien demo (non-UUID) — tidak ada panggilan API. */
  demo: RujukanKonteksDTO;
  terkunci?: boolean;
}

export default function RujukanKeluarPane({ kunjunganId, demo, terkunci }: RujukanKeluarPaneProps) {
  const idDasar = useId();
  const persisted = UUID_RE.test(kunjunganId);
  const [muat, setMuat] = useState<Muat>(persisted ? { status: "memuat" } : { status: "siap", konteks: demo });
  const [surat, setSurat] = useState<RujukanEksternalDTO[]>([]);
  const [isian, setIsian] = useState<IsianRujukan | null>(() => (persisted ? null : DRAF.get(kunjunganId) ?? isianAwal(demo)));
  const [disentuh, setDisentuh] = useState<Set<FieldRujukan>>(new Set());
  const [dicoba, setDicoba] = useState(false);
  const [galatServer, setGalatServer] = useState<Partial<Record<FieldRujukan, string>>>({});
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [menerbitkan, setMenerbitkan] = useState(false);
  const [batal, setBatal] = useState<RujukanEksternalDTO | null>(null);
  const [membatalkan, setMembatalkan] = useState(false);
  const [cetak, setCetak] = useState<RujukanDetail | null>(null);
  const [umumkan, setUmumkan] = useState("");
  const [ulang, setUlang] = useState(0);

  useEffect(() => {
    if (!persisted) return;
    const ac = new AbortController();
    Promise.all([getRujukanKonteks(kunjunganId, ac.signal), listRujukan(kunjunganId, ac.signal)])
      .then(([k, list]) => {
        setMuat({ status: "siap", konteks: k });
        setSurat(list);
        setIsian((prev) => prev ?? DRAF.get(kunjunganId) ?? isianAwal(k));
      })
      .catch((e) => {
        if (!ac.signal.aborted) setMuat({ status: "galat", pesan: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [persisted, kunjunganId, ulang]);

  const konteks = muat.status === "siap" ? muat.konteks : null;
  const galatSemua = useMemo(
    () => (konteks && isian ? { ...periksa(isian, konteks), ...galatServer } : {}),
    [konteks, isian, galatServer],
  );
  const galatTampil = useMemo(() => {
    const out: Partial<Record<FieldRujukan, string>> = {};
    for (const f of URUTAN_FIELD) if (galatSemua[f] && (dicoba || disentuh.has(f))) out[f] = galatSemua[f];
    return out;
  }, [galatSemua, dicoba, disentuh]);

  const ubah = useCallback((patch: Partial<IsianRujukan>, field?: FieldRujukan) => {
    setIsian((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      DRAF.set(kunjunganId, next);
      return next;
    });
    if (field) {
      setDisentuh((s) => (s.has(field) ? s : new Set(s).add(field)));
      setGalatServer((g) => {
        if (!g[field]) return g;
        const rest = { ...g };
        delete rest[field];
        return rest;
      });
    }
  }, [kunjunganId]);

  const fokus = useCallback((f: FieldRujukan) => {
    const el = document.getElementById(idField(idDasar, f));
    if (!el) return;
    const sasaran = el.getAttribute("role") === "radiogroup"
      ? el.querySelector<HTMLElement>('[role="radio"][data-state="checked"]') ?? el.querySelector<HTMLElement>('[role="radio"]:not([disabled])')
      : el;
    sasaran?.scrollIntoView({ block: "center", behavior: "smooth" });
    sasaran?.focus({ preventScroll: true });
  }, [idDasar]);

  const coba = () => {
    const pertama = URUTAN_FIELD.find((f) => galatSemua[f]);
    if (pertama) {
      setDicoba(true);
      const n = URUTAN_FIELD.filter((f) => galatSemua[f]).length;
      setUmumkan(`${n} isian perlu diperbaiki sebelum surat diterbitkan.`);
      fokus(pertama);
      return;
    }
    setKonfirmasi(true);
  };

  const reset = (k: RujukanKonteksDTO) => {
    DRAF.delete(kunjunganId);
    setIsian(isianAwal(k));
    setDisentuh(new Set());
    setDicoba(false);
    setGalatServer({});
  };

  const terbitkan = async () => {
    if (!konteks || !isian) return;
    const prb = isian.tipeRujukan === "2";
    const input = {
      tglRujukan: isian.tglRujukan,
      tglRencanaKunjungan: isian.tglRencana,
      jnsPelayanan: isian.jnsPelayanan,
      tipeRujukan: isian.tipeRujukan,
      catatan: isian.catatan.trim(),
      tujuanRujukan: isian.tujuan ?? { kode: "", nama: "" },
      poliTujuan: prb || !isian.poli ? { kode: "", nama: "" } : isian.poli,
      diagnosa: { kode: isian.diagKode },
    };
    setMenerbitkan(true);
    try {
      let dto: RujukanEksternalDTO;
      if (persisted) {
        dto = await createRujukan(kunjunganId, input);
      } else {
        const diag = konteks.diagnosa.find((d) => d.kode === isian.diagKode);
        const nomor = `DEMO-${String(surat.length + 1).padStart(3, "0")}`;
        dto = {
          id: `demo-${Date.now()}`,
          nomor,
          pencatat: konteks.user,
          createdAt: new Date().toISOString(),
          detail: {
            jenis: konteks.jenis,
            noRujukan: nomor,
            tglRujukan: input.tglRujukan,
            tglRencanaKunjungan: input.tglRencanaKunjungan,
            tglBerlakuKunjungan: tambahHari(input.tglRujukan, MASA_BERLAKU_HARI),
            jnsPelayanan: input.jnsPelayanan,
            tipeRujukan: input.tipeRujukan,
            catatan: input.catatan || undefined,
            asalRujukan: konteks.asal,
            tujuanRujukan: input.tujuanRujukan,
            poliTujuan: input.poliTujuan,
            diagnosa: { kode: input.diagnosa.kode, nama: diag?.nama ?? "" },
            peserta: { ...konteks.peserta, noKartu: konteks.peserta.noKartuSamar },
            dokterPerujuk: konteks.dokterPerujuk,
            noSep: konteks.sep?.noSep,
            terbitAt: new Date().toISOString(),
            pencatat: konteks.user,
          },
        };
      }
      setSurat((s) => [dto, ...s]);
      setKonfirmasi(false);
      reset(konteks);
      toast.success("Surat rujukan terbit", `${dto.nomor} — ${dto.detail.tujuanRujukan.nama}${persisted ? "" : " (contoh, tidak tersimpan)"}`);
      setCetak(dto.detail);
    } catch (e) {
      setKonfirmasi(false);
      const fields = e instanceof ApiError ? (e.details as { fields?: Record<string, string> } | undefined)?.fields : undefined;
      if (fields) {
        const g: Partial<Record<FieldRujukan, string>> = {};
        for (const [k, v] of Object.entries(fields)) if (PETA_GALAT[k]) g[PETA_GALAT[k]] = v;
        setGalatServer(g);
        setDicoba(true);
        const pertama = URUTAN_FIELD.find((f) => g[f]);
        if (pertama) fokus(pertama);
      }
      toast.error("Rujukan belum terbit", e instanceof Error ? e.message : "Coba lagi.");
    } finally {
      setMenerbitkan(false);
    }
  };

  const batalkan = async () => {
    if (!batal) return;
    setMembatalkan(true);
    try {
      if (persisted) await deleteRujukan(kunjunganId, batal.id);
      setSurat((s) => s.filter((r) => r.id !== batal.id));
      toast.success("Surat rujukan dibatalkan", batal.nomor);
      setBatal(null);
    } catch (e) {
      toast.error("Gagal membatalkan", e instanceof Error ? e.message : "Coba lagi.");
    } finally {
      setMembatalkan(false);
    }
  };

  if (muat.status === "memuat" || (muat.status === "siap" && !isian)) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-14 w-full rounded-xl" />
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_19rem]">
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }
  if (muat.status === "galat") {
    return <GalatSederhana judul="Data rujukan gagal dimuat" pesan={muat.pesan} onUlang={() => { setMuat({ status: "memuat" }); setUlang((n) => n + 1); }} />;
  }
  const k = muat.konteks;
  const jkn = k.jenis === "jkn";

  return (
    <div data-accent="sky" className="@container flex flex-col gap-3">
      <p role="status" aria-live="polite" className="sr-only">{umumkan}</p>

      {/* ── Kepala: jalur terbit + peserta ── */}
      <Card className="gap-0 py-2.5">
        <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1",
              jkn ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-100 text-slate-700 ring-slate-200",
            )}
          >
            {jkn ? <ShieldCheck aria-hidden className="size-3.5" /> : <Stethoscope aria-hidden className="size-3.5" />}
            {jkn ? "Rujukan JKN · V-Claim" : "Surat rujukan RS"}
          </span>
          <dl className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-[11px]">
            <div className="flex gap-1"><dt className="text-slate-500">Pasien</dt><dd className="font-medium text-slate-800">{k.peserta.nama}</dd></div>
            <div className="flex gap-1"><dt className="text-slate-500">No. RM</dt><dd className="font-medium tabular-nums text-slate-800">{k.peserta.noMr}</dd></div>
            {jkn && <div className="flex gap-1"><dt className="text-slate-500">No. SEP</dt><dd className="font-medium tabular-nums text-slate-800">{k.sep?.noSep}</dd></div>}
            {jkn && k.peserta.noKartuSamar && <div className="flex gap-1"><dt className="text-slate-500">Kartu</dt><dd className="font-medium tabular-nums text-slate-800">{k.peserta.noKartuSamar}</dd></div>}
            <div className="flex gap-1"><dt className="text-slate-500">Perujuk</dt><dd className="font-medium text-slate-800">{k.dokterPerujuk || "—"}</dd></div>
          </dl>
          {!persisted && <span className="ml-auto rounded bg-amber-50 px-1.5 py-px text-[10px] font-medium text-amber-800 ring-1 ring-amber-200">Data contoh — tidak tersimpan</span>}
        </CardContent>
        {k.alasanUmum && (
          <p className="mx-4 mt-2 flex items-start gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 ring-1 ring-amber-200">
            <AlertTriangle aria-hidden className="mt-px size-3.5 shrink-0" />
            {k.alasanUmum}
          </p>
        )}
      </Card>

      <DaftarSuratTerbit
        items={surat}
        hariIni={k.hariIni}
        onCetak={(r) => setCetak(r.detail)}
        onBatal={setBatal}
        terkunci={terkunci}
      />

      <div className="grid grid-cols-1 items-start gap-3 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <FormRujukan idDasar={idDasar} konteks={k} isian={isian!} ubah={ubah} galat={galatTampil} terkunci={terkunci} />
        <PanelRingkasan
          konteks={k}
          isian={isian!}
          galatSemua={galatSemua}
          onFokus={fokus}
          onTerbit={coba}
          menerbitkan={menerbitkan}
          terkunci={terkunci}
        />
      </div>

      <KonfirmasiTerbit open={konfirmasi} onOpenChange={setKonfirmasi} konteks={k} isian={isian!} onYa={terbitkan} sibuk={menerbitkan} />
      <KonfirmasiBatal target={batal} onOpenChange={(o) => !o && setBatal(null)} onYa={batalkan} sibuk={membatalkan} />
      <RujukanCetakModal open={!!cetak} onClose={() => setCetak(null)} data={cetak} />
    </div>
  );
}
