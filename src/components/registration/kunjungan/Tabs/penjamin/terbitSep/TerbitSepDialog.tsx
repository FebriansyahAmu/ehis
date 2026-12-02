"use client";

// Dialog "Terbitkan SEP" (shadcn Dialog) untuk kunjungan yang SUDAH ada — dibuka dari tab Ubah
// Penjamin sesudah kepesertaan terverifikasi. Langkah adaptif per unit:
//   Rawat jalan → Rujukan → Data SEP → Periksa · IGD / rawat inap → Data SEP → Periksa.
// • Penanda langkah = <ol> dengan aria-current="step"; pindah langkah → fokus ke judul langkah.
// • Hanya langkah aktif yang dirender (langkah lain tak ada di urutan Tab).
// • Galat tampil sesudah menekan Lanjut, dihitung saat render; fokus ke isian salah pertama.
// • Isian TIDAK hilang saat dialog ditutup: komponen tetap terpasang di tab (induk me-reset lewat
//   `key` bila peserta berganti). Klik di luar tidak menutup dialog; selama mengirim, Esc/tutup mati.
// • SEP ditolak BPJS → kembali ke Data SEP + fokus ke isian penyebab, pilihan "Simpan tanpa SEP"
//   (forceSep: penjamin tetap diganti, SEP ditangguhkan) atau perbaiki.
// Submit → POST /kunjungan/:id/penjamin (buildChangePenjaminInput — kontrak sama dengan modal lama).

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FileCheck, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { StepRujukan } from "@/components/registration/patient/modals/daftar-kunjungan/StepRujukan";
import type { RujukanPick } from "@/components/registration/patient/modals/daftar-kunjungan/config";
import type { SkdpPick } from "@/components/registration/patient/modals/daftar-kunjungan/sep/skdpTypes";
import { useSessionOptional } from "@/contexts/SessionContext";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { changePenjamin, type KunjunganDTO } from "@/lib/api/kunjungan";
import { ApiError } from "@/lib/api/client";
import { localYmd } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { BLANK_DRAFT, type BpjsData, type SepDraft } from "../../sep/sepTypes";
import { buildChangePenjaminInput } from "../../sep/ubahPenjaminApi";
import { getIcdName, type IcdOption } from "../../rujukan/rujukanTypes";
import type { SaranDiagnosa } from "../../rujukan/PilihDiagnosa";
import { namaDpjp, useDpjpBpjs } from "../../updateSep/PilihDpjp";
import { Catatan } from "../../kecelakaan/kecelakaanShared";
import { groupDigits } from "../penjaminConfig";
import { IsianSepBaru, type SetSep } from "./IsianSepBaru";
import { PeriksaSep } from "./PeriksaSep";
import {
  KLS_HAK, LANGKAH_LABEL, MEDAN_TOLAK, URUTAN_MEDAN, jnsDariUnit, ringkasanSep, validasiSep,
  type LangkahSep, type UnitSep,
} from "./terbitSepTypes";

const PPK_RS = "0107R001";
const KLS_KODE: Record<string, "1" | "2" | "3"> = { "Kelas I": "1", "Kelas II": "2", "Kelas III": "3" };
const SUMBER_LABEL: Record<RujukanPick["source"], string> = { masuk: "Rujukan masuk", kontrol: "Kontrol pasca rawat inap" };

type Tolak = { code: string; message: string; field?: string };

/** Fokus ke isian dengan id tsb.; bila pembungkus (fieldset), ke kontrol pertama di dalamnya. */
function fokusIsian(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const t = el.matches("input, textarea, button, [tabindex]")
    ? el
    : el.querySelector<HTMLElement>("input, textarea, button, [tabindex]:not([tabindex='-1'])");
  t?.focus();
}

export function TerbitSepDialog({
  open, onOpenChange, patient, kunjungan, peserta, onTerbit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient: PatientMaster;
  kunjungan: KunjunganRecord;
  peserta: BpjsData;
  /** Dipanggil sesudah server menyimpan (SEP terbit, atau ditangguhkan bila `sepError`). */
  onTerbit: (dto: KunjunganDTO) => void;
}) {
  const b = useId();
  const sesi = useSessionOptional();
  const unit: UnitSep = kunjungan.unit === "Rawat Inap" || kunjungan.unit === "IGD" ? kunjungan.unit : "Rawat Jalan";
  const rj = unit === "Rawat Jalan";
  const ranap = unit === "Rawat Inap";
  const penjaminTipe = peserta.jenis === "PBI" ? "BPJS_PBI" : "BPJS_Non_PBI";
  const { daftar: dpjp, galat: dpjpGalat } = useDpjpBpjs();

  const langkah = useMemo<LangkahSep[]>(() => (rj ? ["rujukan", "sep", "periksa"] : ["sep", "periksa"]), [rj]);
  const [idx, setIdx] = useState(0);
  const kini = langkah[Math.min(idx, langkah.length - 1)];

  const [rujukan, setRujukan] = useState<RujukanPick>({ source: "masuk", noRujukan: "", diagnosa: null });
  const kodeAwal = kunjungan.kodeICD?.split(",")[0]?.trim() ?? "";
  const [diag, setDiag] = useState<IcdOption | null>(kodeAwal ? { code: kodeAwal, name: getIcdName(kodeAwal) } : null);
  const [draft, setDraft] = useState<SepDraft>(() => {
    const today = localYmd(new Date());
    return {
      ...BLANK_DRAFT,
      noKartu: peserta.noKartu,
      namaPeserta: peserta.nama,
      klsRawatHak: KLS_KODE[peserta.kelas] ?? "2",
      jenisPeserta: peserta.jenis,
      jnsPelayanan: jnsDariUnit(unit),
      tglSep: today,
      noMR: patient.noRM,
      noTelp: patient.noHp ?? "",
      ppkPelayanan: PPK_RS,
      poliTujuan: rj ? (kunjungan.poli ?? "") : unit === "IGD" ? "IGD" : "",
      diagAwal: kodeAwal,
      user: sesi?.session?.namaTampil ?? "Operator Loket",
      // IGD / RI → rujukan INTERNAL RS (Faskes 2), tanggal = hari SEP.
      ...(!rj ? { asalRujukan: "2" as const, tglRujukan: today, ppkRujukan: PPK_RS } : {}),
    };
  });

  const [coba, setCoba] = useState(false);
  const [cobaRujukan, setCobaRujukan] = useState(false);
  const [mengirim, setMengirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  const [tolak, setTolak] = useState<Tolak | null>(null);
  const kirimAbort = useRef<AbortController | null>(null);
  useEffect(() => () => kirimAbort.current?.abort(), []);

  const judulRef = useRef<HTMLHeadingElement>(null);
  const fokusSetelah = useRef<string | null>(null);
  useEffect(() => {
    const t = fokusSetelah.current;
    if (!t) return;
    fokusSetelah.current = null;
    requestAnimationFrame(() => (t === "judul" ? judulRef.current?.focus() : fokusIsian(t)));
  });

  const galat = coba ? validasiSep(draft, unit) : {};
  const rujukanLengkap = rujukan.noRujukan.length > 0 && rujukan.diagnosa !== null;

  // ── Setter isian + aturan turunan ──
  const set: SetSep = (k, v) =>
    setDraft((d) => {
      const n = { ...d, [k]: v } as SepDraft;
      if (k === "naikKelas" && !v) Object.assign(n, { klsRawatNaik: "", pembiayaan: "", penanggungJawab: "" });
      if (k === "pembiayaan") n.penanggungJawab = v === "1" ? "Pribadi" : d.penanggungJawab === "Pribadi" ? "" : d.penanggungJawab;
      if (k === "tujuanKunj") {
        n.flagProcedure = v === "1" ? d.flagProcedure || "0" : "";
        n.kdPenunjang = v === "1" ? d.kdPenunjang : "";
        n.assesmentPel = v === "1" ? "" : d.assesmentPel;
      }
      if (k === "lakaLantas" && v === "0") Object.assign(n, { noLP: "", tglKejadian: "", keteranganLaka: "", suplesi: "0", noSepSuplesi: "" });
      if (k === "suplesi" && v === "0") n.noSepSuplesi = "";
      return n;
    });

  const ubahDiag = (v: IcdOption | null) => {
    setDiag(v);
    setDraft((d) => ({ ...d, diagAwal: v?.code ?? "" }));
  };

  const pilihSkdp = (p: SkdpPick | null) => {
    if (!p) {
      set("skdpNoSurat", "");
      return;
    }
    setDraft((d) => ({
      ...d,
      skdpNoSurat: p.noReferensi ?? "",
      skdpKodeDPJP: p.kodeDokter ?? d.skdpKodeDPJP,
      // Surat kontrol pasca ranap → perujuk = RS sendiri (Faskes 2).
      ...(p.source === "kontrol" ? { ppkRujukan: d.ppkPelayanan, asalRujukan: "2" as const } : {}),
    }));
    if (p.diagAwalKode && !diag) ubahDiag({ code: p.diagAwalKode, name: p.diagAwalNama || getIcdName(p.diagAwalKode) });
  };

  const saran: SaranDiagnosa[] = [];
  if (rujukan.diagnosa) saran.push({ opsi: rujukan.diagnosa, sumber: "rujukan" });
  if (kodeAwal && kodeAwal !== rujukan.diagnosa?.code) saran.push({ opsi: { code: kodeAwal, name: getIcdName(kodeAwal) }, sumber: "kunjungan ini" });

  // ── Navigasi ──
  const keLangkah = (target: LangkahSep, fokus = "judul") => {
    const i = langkah.indexOf(target);
    if (i < 0) return;
    fokusSetelah.current = fokus;
    setIdx(i);
  };

  const lanjut = () => {
    setGalatKirim(null);
    if (kini === "rujukan") {
      if (!rujukanLengkap) {
        setCobaRujukan(true);
        return;
      }
      // Masuk Data SEP → turunkan field rujukan (bebas diubah sesudahnya).
      setDraft((d) => ({
        ...d,
        noRujukan: rujukan.noRujukan,
        // Rujukan masuk V-Claim membawa tanggal, PPK & asal perujuk → isian SEP terisi sendiri.
        asalRujukan: rujukan.source === "kontrol" ? "2" : rujukan.asalRujukan ?? d.asalRujukan,
        ppkRujukan: rujukan.source === "kontrol" ? d.ppkPelayanan : rujukan.ppkRujukan || d.ppkRujukan,
        tglRujukan: rujukan.tglRujukan || d.tglRujukan,
        poliTujuan: kunjungan.poli ?? d.poliTujuan,
      }));
      if (rujukan.diagnosa && (!diag || diag.code === kodeAwal)) ubahDiag(rujukan.diagnosa);
      keLangkah("sep");
      return;
    }
    if (kini === "sep") {
      const g = validasiSep(draft, unit);
      const pertama = URUTAN_MEDAN.find((m) => g[m]);
      if (pertama) {
        setCoba(true);
        fokusSetelah.current = `${b}-${pertama}`;
        return;
      }
      keLangkah("periksa");
    }
  };

  const kembali = () => {
    setGalatKirim(null);
    const i = Math.max(idx - 1, 0);
    fokusSetelah.current = "judul";
    setIdx(i);
  };

  // ── Kirim ──
  async function kirim(paksa = false) {
    if (mengirim) return;
    setGalatKirim(null);
    setMengirim(true);
    const ac = new AbortController();
    kirimAbort.current = ac;
    try {
      const input = buildChangePenjaminInput({
        penjaminTipe,
        issueSep: true,
        sepDraft: { ...draft, diagAwal: diag?.code ?? "" },
        rujukan: rj ? rujukan : null,
        needsRujukan: rj,
        noKartu: peserta.noKartu,
        forceSep: paksa,
      });
      const { kunjungan: hasil } = await changePenjamin(kunjungan.id, input, ac.signal);
      if (hasil.sepError) {
        toast.error("SEP belum terbit", `${hasil.sepError.message} — penjamin tetap diganti ke BPJS.`);
      } else {
        toast.success("SEP terbit", hasil.sep?.noSep ? `No. SEP ${hasil.sep.noSep}` : `Kunjungan ${hasil.noKunjungan}`);
      }
      setTolak(null);
      onTerbit(hasil);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (err instanceof ApiError) {
        const sr = (err.details as { sepReject?: Tolak } | undefined)?.sepReject;
        if (sr) {
          setTolak(sr);
          const medan = sr.field ? MEDAN_TOLAK[sr.field]?.medan : undefined;
          keLangkah("sep", medan ? `${b}-${medan}` : "judul");
          return;
        }
        const fe = err.fieldErrors();
        setGalatKirim(fe.length ? `${err.message}: ${fe.map((f) => f.message).join(", ")}` : err.message);
      } else {
        setGalatKirim("Gagal mengirim ke server. Periksa koneksi lalu coba lagi.");
      }
    } finally {
      setMengirim(false);
    }
  }

  const tolakLabel = tolak?.field ? MEDAN_TOLAK[tolak.field]?.label : undefined;
  const grup = kini === "periksa"
    ? ringkasanSep({ ...draft, diagAwal: diag?.code ?? "" }, unit, {
        diag,
        namaDpjp: draft.dpjpLayan ? namaDpjp(dpjp, draft.dpjpLayan) : "",
        noRujukan: rujukan.noRujukan,
        sumberRujukan: SUMBER_LABEL[rujukan.source],
      })
    : [];

  return (
    <Dialog open={open} onOpenChange={(o) => !mengirim && onOpenChange(o)}>
      <DialogContent
        data-accent="emerald"
        showCloseButton={!mengirim}
        onEscapeKeyDown={(e) => mengirim && e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
      >
        <DialogHeader className="gap-2 border-b border-slate-100 px-5 pt-5 pb-3 text-left">
          <DialogTitle className="text-base">Terbitkan SEP</DialogTitle>
          <DialogDescription className="text-xs">
            {patient.name} · <span className="tabular-nums">{kunjungan.noKunjungan}</span> · {unit}
          </DialogDescription>
          <div className="flex flex-wrap items-center gap-1.5">
            <BadgeNada tone="emerald" titik>{peserta.status === "Aktif" ? "Peserta aktif" : "Tidak aktif"}</BadgeNada>
            <BadgeNada tone="slate" className="tabular-nums">{groupDigits(peserta.noKartu)}</BadgeNada>
            <BadgeNada tone="slate">{peserta.jenis} · {KLS_HAK[draft.klsRawatHak] ?? peserta.kelas}</BadgeNada>
          </div>
          <nav aria-label="Langkah penerbitan SEP">
            <ol className="flex flex-wrap items-center gap-1.5 pt-1">
              {langkah.map((l, i) => {
                const selesai = i < idx;
                const aktif = i === idx;
                return (
                  <li key={l} aria-current={aktif ? "step" : undefined} className="flex items-center gap-1.5">
                    {i > 0 && <span aria-hidden="true" className="h-px w-4 bg-slate-300" />}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]",
                        aktif ? "bg-emerald-600 font-medium text-white" : selesai ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600",
                      )}
                    >
                      {selesai ? <Check aria-hidden="true" className="size-3" /> : <span aria-hidden="true" className="tabular-nums">{i + 1}</span>}
                      {LANGKAH_LABEL[l]}
                      {selesai && <span className="sr-only"> (selesai)</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          </nav>
        </DialogHeader>

        <div className="@container relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/60 px-5 py-4">
          <h3 ref={judulRef} tabIndex={-1} className="mb-3 text-sm font-semibold text-slate-900 outline-none">
            {LANGKAH_LABEL[kini]}
            <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
              · langkah {idx + 1} dari {langkah.length}
            </span>
          </h3>

          {tolak && (
            <Catatan
              nada="amber"
              ikon={TriangleAlert}
              peran="alert"
              className="mb-3"
              judul={`SEP ditolak BPJS · kode ${tolak.code}`}
              aksi={
                <div className="flex shrink-0 flex-col gap-1">
                  <Button type="button" size="xs" variant="outline" onClick={() => kirim(true)} disabled={mengirim} className={cn(SENTUH, "bg-white")}>
                    Simpan tanpa SEP
                  </Button>
                  <Button type="button" size="xs" variant="ghost" onClick={() => setTolak(null)} disabled={mengirim} className={SENTUH}>
                    Perbaiki dulu
                  </Button>
                </div>
              }
            >
              {tolak.message}
              {tolakLabel && <> — periksa <span className="font-semibold">{tolakLabel}</span>.</>} &ldquo;Simpan tanpa SEP&rdquo; tetap
              mengganti penjamin ke BPJS; SEP diterbitkan nanti.
            </Catatan>
          )}

          {galatKirim && (
            <Catatan nada="rose" ikon={TriangleAlert} peran="alert" className="mb-3" judul="Gagal menyimpan"
              aksi={
                <Button type="button" size="xs" variant="outline" onClick={() => kirim()} disabled={mengirim} className={cn(SENTUH, "shrink-0 bg-white")}>
                  <RotateCcw aria-hidden="true" />
                  Coba lagi
                </Button>
              }
            >
              {galatKirim}
            </Catatan>
          )}

          {kini === "rujukan" && (
            <div className="flex flex-col gap-3">
              {cobaRujukan && !rujukanLengkap && (
                <Catatan nada="rose" peran="alert">Pilih rujukan dan diagnosanya dulu sebelum lanjut.</Catatan>
              )}
              <StepRujukan
                patientId={patient.id}
                noBpjs={peserta.noKartu || patient.penjamin.nomor || "—"}
                rujukan={rujukan}
                setRujukan={setRujukan}
              />
            </div>
          )}

          {kini === "sep" && (
            <IsianSepBaru
              b={b}
              unit={unit}
              draft={draft}
              set={set}
              galat={galat}
              diag={diag}
              onDiag={ubahDiag}
              saran={saran}
              dpjp={dpjp}
              dpjpGalat={dpjpGalat}
              rujukanRingkas={rj ? { noRujukan: rujukan.noRujukan, sumber: SUMBER_LABEL[rujukan.source] } : null}
              onGantiRujukan={rj ? () => keLangkah("rujukan") : undefined}
              patientId={patient.id}
              noRM={patient.noRM}
              kunjunganId={kunjungan.id}
              onPickSkdp={pilihSkdp}
            />
          )}

          {kini === "periksa" && (
            <PeriksaSep grup={grup} draft={{ ...draft, diagAwal: diag?.code ?? "" }} noSepLama={kunjungan.noSEP} onUbah={() => keLangkah("sep")} />
          )}
        </div>

        <DialogFooter className="flex-row flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3 sm:justify-between">
          <p className="min-w-0 flex-1 text-[11px] text-muted-foreground">
            {kini === "sep" && coba && Object.keys(galat).length > 0
              ? <span className="font-medium text-rose-700">{Object.keys(galat).length} isian perlu diperbaiki</span>
              : ranap ? "Rawat inap wajib memakai No. SPRI." : "Tanggal SEP mengikuti hari pelayanan."}
          </p>
          <div className="flex items-center gap-1.5">
            {idx > 0 ? (
              <Button type="button" variant="ghost" size="xs" onClick={kembali} disabled={mengirim} className={SENTUH}>
                <ArrowLeft aria-hidden="true" />
                Kembali
              </Button>
            ) : (
              <Button type="button" variant="ghost" size="xs" onClick={() => onOpenChange(false)} disabled={mengirim} className={SENTUH}>
                Tutup
              </Button>
            )}
            {kini === "periksa" ? (
              <Button type="button" size="xs" onClick={() => kirim()} disabled={mengirim} className={SENTUH}>
                {mengirim ? <Spinner /> : <FileCheck aria-hidden="true" />}
                {mengirim ? "Mengirim…" : "Terbitkan SEP"}
              </Button>
            ) : (
              <Button type="button" size="xs" onClick={lanjut} className={SENTUH}>
                Lanjut
                <ArrowRight aria-hidden="true" />
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
