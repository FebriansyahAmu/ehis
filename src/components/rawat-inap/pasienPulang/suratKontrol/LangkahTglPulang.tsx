"use client";

// Langkah 2 — tanggal pulang di SEP rawat inap (V-Claim SEP/2.0/updtglplg).
// Dikirim OTOMATIS oleh server saat kunjungan diselesaikan di sub-menu Pasien Pulang (tanggal =
// tanggal keluar, status = disposisi). Kartu ini hanya menampilkan hasilnya. Bila kiriman otomatis
// gagal (galat V-Claim, atau data yang tak ada di EHIS: No. surat meninggal / No. LP KLL) →
// tampil alasan + isian pelengkap + tombol "Kirim ulang".

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Braces, ChevronDown, CircleAlert, RefreshCw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { getPulangSep, updatePulangSep, type PulangSepDTO } from "@/lib/api/sep/tglPulang";
import { STATUS_PULANG_LABEL } from "@/lib/sep/pulangSep";
import PilihTanggal from "./PilihTanggal";
import {
  BarisData, Isian, KartuLangkah, Lencana, ariaGalat, fmtTgl, fmtWaktu, pesanGalat, type StatusLangkah,
} from "./suratKontrolUi";

type Galat = Partial<Record<"noSuratMeninggal" | "tglMeninggal" | "noLpManual", string>>;

export default function LangkahTglPulang({
  data, kunjunganId, userNama, onUpdated,
}: {
  data: PulangSepDTO;
  kunjunganId: string;
  userNama: string;
  onUpdated: (d: PulangSepDTO) => void;
}) {
  const { sep, saran, tahap, bpjs } = data;
  const meninggal = saran.statusPulang === "4";
  const kll = !!sep?.kll;

  const [noSurat, setNoSurat] = useState(sep?.noSuratMeninggal ?? saran.noSuratMeninggal ?? "");
  const [tglMeninggal, setTglMeninggal] = useState(sep?.tglMeninggal ?? saran.tglMeninggal ?? "");
  const [noLp, setNoLp] = useState(sep?.noLpManual ?? sep?.noLp ?? "");
  const [galat, setGalat] = useState<Galat>({});
  const [sibuk, setSibuk] = useState(false);
  const refs = {
    noSuratMeninggal: useRef<HTMLInputElement>(null),
    tglMeninggal: useRef<HTMLButtonElement>(null),
    noLpManual: useRef<HTMLInputElement>(null),
  };

  // Galat lapangan dari kiriman otomatis (mis. surat meninggal belum ada) → tandai isiannya.
  useEffect(() => {
    const g = sep?.tglPulangGalat ?? "";
    if (/surat keterangan meninggal/i.test(g)) setGalat({ noSuratMeninggal: g });
    else if (/No\. LP/i.test(g)) setGalat({ noLpManual: g });
  }, [sep?.tglPulangGalat]);

  const sudahSama = !!sep?.tglPulang && sep.tglPulang === saran.tglPulang;
  const perluKirim = bpjs && !!sep?.terbit && !!saran.tglPulang && (tahap === "perlu-update" || tahap === "berubah");

  const payload = useMemo(() => ({
    request: {
      t_sep: {
        noSep: sep?.noSep ?? "",
        statusPulang: saran.statusPulang ?? "",
        noSuratMeninggal: meninggal ? noSurat.trim() : "",
        tglMeninggal: meninggal ? tglMeninggal : "",
        tglPulang: saran.tglPulang ?? "",
        noLPManual: kll ? noLp.trim() : "",
        user: sudahSama ? sep?.tglPulangOleh ?? userNama : userNama,
      },
    },
  }), [sep?.noSep, sep?.tglPulangOleh, saran.statusPulang, saran.tglPulang, meninggal, noSurat, tglMeninggal, kll, noLp, userNama, sudahSama]);

  if (!bpjs) {
    return (
      <KartuLangkah no={2} id="langkah-sep" judul="Tanggal pulang SEP" status="lewati"
        lencana={<Lencana nada="netral" titik={false}>Tidak diperlukan</Lencana>}
        ket="Pasien non-BPJS — tanggal pulang cukup tercatat pada kunjungan." />
    );
  }

  let status: StatusLangkah = "aktif";
  if (tahap === "belum-selesai" || tahap === "tanpa-sep") status = "terkunci";
  else if (sudahSama) status = "selesai";

  const lencana = tahap === "tanpa-sep"
    ? <Lencana nada="waspada">SEP RI belum terbit</Lencana>
    : tahap === "belum-selesai" ? <Lencana nada="netral">Menunggu kunjungan selesai</Lencana>
    : sudahSama ? <Lencana nada="aman">Terkirim otomatis</Lencana>
    : tahap === "berubah" ? <Lencana nada="waspada">Tanggal berbeda</Lencana>
    : <Lencana nada="waspada">Belum terkirim</Lencana>;

  function periksa(): boolean {
    const g: Galat = {};
    if (meninggal && !noSurat.trim()) g.noSuratMeninggal = "No. surat keterangan meninggal wajib diisi";
    if (meninggal && tglMeninggal && saran.tglPulang && tglMeninggal > saran.tglPulang) g.tglMeninggal = "Tidak boleh sesudah tanggal pulang";
    if (kll && !noLp.trim()) g.noLpManual = "No. LP wajib untuk SEP kecelakaan lalu lintas";
    setGalat(g);
    const pertama = (Object.keys(g) as (keyof Galat)[])[0];
    if (pertama) refs[pertama].current?.focus();
    return !pertama;
  }

  async function kirimUlang() {
    if (!sep || !periksa()) return;
    setSibuk(true);
    try {
      const hasil = await updatePulangSep(kunjunganId, {
        version: sep.version, noSuratMeninggal: noSurat.trim(), tglMeninggal, noLpManual: noLp.trim(),
      });
      onUpdated(hasil);
      toast.success("Tanggal pulang terkirim ke SEP", `SEP ${sep.noSep} · pulang ${fmtTgl(hasil.sep?.tglPulang)}`);
    } catch (e) {
      const field = e instanceof ApiError && e.details && typeof e.details === "object" && "field" in e.details
        ? String((e.details as { field: unknown }).field) : null;
      if (field && field in refs) setGalat({ [field as keyof Galat]: pesanGalat(e) } as Galat);
      toast.error("Tanggal pulang belum terkirim", pesanGalat(e));
      // Muat ulang agar galat tersimpan & versi SEP terbaru ikut tampil.
      getPulangSep(kunjunganId).then(onUpdated).catch(() => undefined);
    } finally {
      setSibuk(false);
    }
  }

  return (
    <KartuLangkah
      no={2} id="langkah-sep" judul="Tanggal pulang SEP" status={status} lencana={lencana}
      ket={status === "terkunci"
        ? data.alasan
        : "Dikirim otomatis ke V-Claim saat kunjungan diselesaikan — SEP rawat inap tertutup, syarat surat kontrol."}
    >
      {status !== "terkunci" && sep && (
        <div className="grid gap-3">
          {/* Perbandingan: tanggal keluar kunjungan → tanggal pulang di SEP */}
          <div className="grid gap-2 @md:grid-cols-[1fr_auto_1fr] @md:items-center">
            <div className="rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-slate-200">
              <p className="text-[11px] text-slate-500">Tanggal keluar kunjungan</p>
              <p className="text-sm font-semibold text-slate-800">{fmtTgl(saran.tglPulang)}</p>
              <p className="text-[11px] text-slate-500 tabular-nums">{fmtWaktu(data.kunjungan.selesaiAt)}</p>
            </div>
            <ArrowRight aria-hidden="true" className="mx-auto hidden size-4 text-slate-400 @md:block" />
            <div className={cn("rounded-lg px-3 py-2.5 ring-1",
              sudahSama ? "bg-emerald-50 ring-emerald-200" : "bg-amber-50 ring-amber-200")}>
              <p className={cn("text-[11px]", sudahSama ? "text-emerald-700" : "text-amber-800")}>Tanggal pulang di SEP</p>
              <p className={cn("text-sm font-semibold", sudahSama ? "text-emerald-900" : "text-amber-900")}>
                {sep.tglPulang ? fmtTgl(sep.tglPulang) : "Belum terkirim"}
              </p>
              <p className={cn("flex items-center gap-1 text-[11px] tabular-nums", sudahSama ? "text-emerald-700" : "text-amber-800")}>
                {sep.tglPulangAt
                  ? <><Zap className="size-3" aria-hidden="true" />{fmtWaktu(sep.tglPulangAt)} · {sep.tglPulangOleh ?? "—"}</>
                  : "Menunggu kiriman ulang"}
              </p>
            </div>
          </div>

          <dl className="grid @lg:grid-cols-2 @lg:gap-x-6">
            <BarisData label="No. SEP">{sep.noSep}</BarisData>
            <BarisData label="Tanggal SEP">{fmtTgl(sep.tglSep, { day: "numeric", month: "long", year: "numeric" })}</BarisData>
            <BarisData label="Status pulang">
              {saran.statusPulang ? `${saran.statusPulang} · ${STATUS_PULANG_LABEL[saran.statusPulang]}` : "—"}
              <span className="block text-[11px] font-normal text-slate-500">Dari disposisi kepulangan</span>
            </BarisData>
            {kll && <BarisData label="Jaminan">Kecelakaan lalu lintas</BarisData>}
          </dl>

          {perluKirim && (
            <div className="grid gap-3 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2.5">
              <p role="status" className="flex items-start gap-1.5 text-xs text-amber-900">
                <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  <span className="font-medium">Kiriman otomatis belum berhasil.</span>{" "}
                  {sep.tglPulangGalat ?? data.alasan}
                </span>
              </p>

              {(meninggal || kll) && (
                <fieldset className="grid gap-3 @lg:grid-cols-2">
                  <legend className="mb-1 text-xs font-medium text-slate-700">Data pelengkap V-Claim (tidak tercatat di EHIS)</legend>
                  {meninggal && (
                    <>
                      <Isian id="sk-no-meninggal" label="No. surat keterangan meninggal" wajib galat={galat.noSuratMeninggal}>
                        <Input ref={refs.noSuratMeninggal} id="sk-no-meninggal" value={noSurat} maxLength={40} autoComplete="off"
                          onChange={(e) => { setNoSurat(e.target.value); setGalat((g) => ({ ...g, noSuratMeninggal: undefined })); }}
                          className="h-8 bg-white text-xs" {...ariaGalat("sk-no-meninggal", galat.noSuratMeninggal)} />
                      </Isian>
                      <Isian id="sk-tgl-meninggal" label="Tanggal meninggal" galat={galat.tglMeninggal} hint="Terisi dari disposisi — ubah bila keliru.">
                        <PilihTanggal
                          id="sk-tgl-meninggal" value={tglMeninggal} max={saran.tglPulang ?? undefined} hariIni={data.hariIni}
                          onChange={(t) => { setTglMeninggal(t); setGalat((g) => ({ ...g, tglMeninggal: undefined })); }}
                          triggerRef={refs.tglMeninggal} invalid={!!galat.tglMeninggal}
                          describedBy={galat.tglMeninggal ? "sk-tgl-meninggal-galat" : "sk-tgl-meninggal-hint"}
                          className="w-full bg-white"
                        />
                      </Isian>
                    </>
                  )}
                  {kll && (
                    <Isian id="sk-no-lp" label="No. LP (laporan polisi)" wajib galat={galat.noLpManual} hint={sep.noLp ? "Terisi dari data kecelakaan SEP." : undefined}>
                      <Input ref={refs.noLpManual} id="sk-no-lp" value={noLp} maxLength={40} autoComplete="off"
                        onChange={(e) => { setNoLp(e.target.value); setGalat((g) => ({ ...g, noLpManual: undefined })); }}
                        className="h-8 bg-white text-xs" {...ariaGalat("sk-no-lp", galat.noLpManual)} />
                    </Isian>
                  )}
                </fieldset>
              )}

              <div className="flex justify-end">
                <Button size="xs" disabled={sibuk} onClick={kirimUlang}>
                  {sibuk ? <Spinner className="size-3" /> : <RefreshCw />}Kirim ulang ke V-Claim
                </Button>
              </div>
            </div>
          )}

          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button size="xs" variant="ghost" className="group text-slate-600">
                <Braces />Payload SEP/2.0/updtglplg{sudahSama ? " (terkirim)" : ""}
                <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">
                {JSON.stringify(payload, null, 2)}
              </pre>
            </CollapsibleContent>
          </Collapsible>
        </div>
      )}
    </KartuLangkah>
  );
}
