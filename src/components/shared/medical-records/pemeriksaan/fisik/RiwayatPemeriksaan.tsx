"use client";

// Riwayat pemeriksaan fisik — perjalanan pasien.
//  • Lingkup: kunjungan ini / semua kunjungan pasien (IGD → rawat inap → kontrol RJ).
//  • Matriks perkembangan: baris sistem × kolom pemeriksaan (lama → baru) — sekilas tampak sistem
//    yang menjadi abnormal atau membaik.
//  • Linimasa per hari; tiap pemeriksaan menandai perubahan dibanding pemeriksaan sebelumnya.

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, CircleAlert, History, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/ui/utils";
import { ApiError } from "@/lib/api/client";
import { getPemeriksaanFisik, type PemeriksaanFisikDTO } from "@/lib/api/pemeriksaan/pemeriksaanFisik";
import { KESADARAN_LABEL, KU_LABEL, SISTEM_BY_KEY, SISTEM_FISIK, TEMUAN_LAMA, labelTemuan } from "@/lib/pemeriksaan/fisik/katalogFisik";
import { Bagian, LencanaSistem, Segmen, UNIT_LABEL, UNIT_TITIK, fmtHari, fmtJam, fmtWaktu, kunciHari } from "./fisikUi";

type Lingkup = "kunjungan" | "pasien";
type Saring = "semua" | "abnormal";

interface Perubahan { baru: string[]; membaik: string[]; ku?: string; kesadaran?: string }

function bandingkan(kini: PemeriksaanFisikDTO, sebelum?: PemeriksaanFisikDTO): Perubahan {
  if (!sebelum) return { baru: [], membaik: [] };
  const baru: string[] = [];
  const membaik: string[] = [];
  for (const def of SISTEM_FISIK) {
    const a = sebelum.sistem[def.key]?.status;
    const b = kini.sistem[def.key]?.status;
    if (b === "abnormal" && a !== "abnormal") baru.push(def.label);
    if (a === "abnormal" && b === "normal") membaik.push(def.label);
  }
  return {
    baru, membaik,
    ku: sebelum.ku !== kini.ku ? `${KU_LABEL[sebelum.ku as keyof typeof KU_LABEL] ?? sebelum.ku} → ${KU_LABEL[kini.ku as keyof typeof KU_LABEL] ?? kini.ku}` : undefined,
    kesadaran: sebelum.kesadaran !== kini.kesadaran ? `${KESADARAN_LABEL[sebelum.kesadaran] ?? sebelum.kesadaran} → ${KESADARAN_LABEL[kini.kesadaran] ?? kini.kesadaran}` : undefined,
  };
}

const jumlahAbnormal = (r: PemeriksaanFisikDTO) => Object.values(r.sistem).filter((h) => h.status === "abnormal").length;

function Matriks({ rows }: { rows: PemeriksaanFisikDTO[] }) {
  const kolom = [...rows].slice(0, 12).reverse(); // 12 terbaru, lama → baru
  const sistem = SISTEM_FISIK.filter((d) => kolom.some((r) => r.sistem[d.key]));
  if (kolom.length < 2 || sistem.length === 0) return null;
  return (
    <Bagian judul="Perkembangan per sistem" ket={`${kolom.length} pemeriksaan terakhir, lama → baru`}>
      <div className="-mx-4 -mt-4 overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-xs">
          <caption className="sr-only">Status tiap sistem per pemeriksaan</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-white px-4 py-2 text-left font-medium text-slate-500">Sistem</th>
              {kolom.map((r) => (
                <th key={r.id} scope="col" className="px-1.5 py-2 text-center font-normal whitespace-nowrap text-slate-500">
                  <span className="flex flex-col items-center gap-0.5">
                    <span className={cn("size-1.5 rounded-full", UNIT_TITIK[r.unit])} title={UNIT_LABEL[r.unit]} />
                    <span className="tabular-nums">{new Date(r.waktuPemeriksaan).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</span>
                    <span className="tabular-nums text-[10px] text-slate-400">{fmtJam(r.waktuPemeriksaan)}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sistem.map((d) => (
              <tr key={d.key}>
                <th scope="row" className="sticky left-0 z-10 border-t border-slate-100 bg-white px-4 py-1.5 text-left font-normal whitespace-nowrap text-slate-700">{d.label}</th>
                {kolom.map((r) => {
                  const st = r.sistem[d.key]?.status;
                  return (
                    <td key={r.id} className="border-t border-slate-100 px-1.5 py-1.5 text-center">
                      <span
                        className={cn(
                          "mx-auto block size-3 rounded-full",
                          st === "abnormal" ? "bg-red-500" : st === "normal" ? "bg-emerald-500" : "border border-dashed border-slate-300",
                        )}
                        title={st === "abnormal" ? "Abnormal" : st === "normal" ? "Normal" : "Tidak diperiksa"}
                      />
                      <span className="sr-only">{st === "abnormal" ? "Abnormal" : st === "normal" ? "Normal" : "Tidak diperiksa"}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-500">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-emerald-500" /> Normal</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-red-500" /> Abnormal</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-full border border-dashed border-slate-300" /> Tidak diperiksa</span>
      </p>
    </Bagian>
  );
}

function Entri({ r, ubah, tampilUnit, terbuka }: { r: PemeriksaanFisikDTO; ubah: Perubahan; tampilUnit: boolean; terbuka: boolean }) {
  const [buka, setBuka] = useState(terbuka);
  const diperiksa = SISTEM_FISIK.filter((d) => r.sistem[d.key]);
  const tidak = SISTEM_FISIK.filter((d) => !d.opsional && !r.sistem[d.key]);
  const temuanLama = r.temuanAbnormal.filter((t) => !t.includes("."));
  const nAbn = jumlahAbnormal(r);
  return (
    <Collapsible open={buka} onOpenChange={setBuka} asChild>
      <li className="rounded-lg border border-slate-200 bg-white">
        <CollapsibleTrigger className="flex w-full items-start gap-2 rounded-lg px-3 py-2.5 text-left outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-500/60">
          <ChevronRight aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0 text-slate-400 transition-transform", buka && "rotate-90")} />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
              <span className="font-semibold tabular-nums text-slate-800">{fmtJam(r.waktuPemeriksaan)}</span>
              {tampilUnit && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                  <span aria-hidden="true" className={cn("size-1.5 rounded-full", UNIT_TITIK[r.unit])} />{UNIT_LABEL[r.unit]}
                </span>
              )}
              <span className="text-xs text-slate-500">{r.dokter || r.perawat || "—"}</span>
            </p>
            <p className="text-xs text-slate-600">
              {KU_LABEL[r.ku as keyof typeof KU_LABEL] ?? r.ku} · {KESADARAN_LABEL[r.kesadaran] ?? r.kesadaran} ·{" "}
              <span className="tabular-nums">{diperiksa.length}</span> sistem diperiksa
              {nAbn > 0 && <>, <span className="font-medium tabular-nums text-red-700">{nAbn} abnormal</span></>}
            </p>
            {(ubah.baru.length > 0 || ubah.membaik.length > 0 || ubah.ku || ubah.kesadaran) && (
              <ul aria-label="Perubahan dari pemeriksaan sebelumnya" className="flex flex-wrap gap-1">
                {ubah.baru.map((x) => <li key={`b-${x}`} className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] text-red-800 ring-1 ring-red-200">Baru abnormal: {x}</li>)}
                {ubah.membaik.map((x) => <li key={`m-${x}`} className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-800 ring-1 ring-emerald-200">Kembali normal: {x}</li>)}
                {ubah.ku && <li className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800 ring-1 ring-amber-200">KU {ubah.ku}</li>}
                {ubah.kesadaran && <li className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800 ring-1 ring-amber-200">Kesadaran {ubah.kesadaran}</li>}
              </ul>
            )}
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent className="border-t border-slate-100 px-3 py-3 text-xs">
          <dl className="space-y-2">
            {diperiksa.map((d) => {
              const h = r.sistem[d.key];
              return (
                <div key={d.key} className="grid gap-1 @2xl:grid-cols-[11rem_1fr]">
                  <dt className="flex items-center gap-2 font-medium text-slate-700">{d.label} <LencanaSistem status={h.status} /></dt>
                  <dd className="text-slate-700">
                    {h.temuan.length > 0 && <span className="font-medium text-red-800">{h.temuan.map((id) => labelTemuan(d.key, id)).join(", ")}. </span>}
                    {h.teks}
                  </dd>
                </div>
              );
            })}
            {Object.keys(r.sistem).filter((k) => !SISTEM_BY_KEY.has(k)).map((k) => (
              <div key={k} className="grid gap-1 @2xl:grid-cols-[11rem_1fr]"><dt className="font-medium text-slate-700">{k}</dt><dd>{r.sistem[k].teks}</dd></div>
            ))}
          </dl>
          {tidak.length > 0 && <p className="mt-2 text-slate-500">Tidak diperiksa: {tidak.map((d) => d.label).join(", ")}</p>}
          {r.catatanGeneralis && <p className="mt-2 text-slate-700"><span className="font-medium">Keadaan umum:</span> {r.catatanGeneralis}</p>}
          {!(r.orientasi.waktu && r.orientasi.tempat && r.orientasi.orang) && (
            <p className="mt-1 text-red-800">Orientasi terganggu: {(["waktu", "tempat", "orang"] as const).filter((k) => !r.orientasi[k]).join(", ")}</p>
          )}
          {r.catatanUmum && <p className="mt-2 text-slate-700"><span className="font-medium">Kesimpulan:</span> {r.catatanUmum}</p>}
          {(r.mobilitas || r.temuanLain.length > 0 || temuanLama.length > 0) && (
            <p className="mt-2 text-slate-500">
              Data form lama — {[r.mobilitas && `Mobilitas ${r.mobilitas}`, ...temuanLama.map((t) => TEMUAN_LAMA[t] ?? t), ...r.temuanLain].filter(Boolean).join(" · ")}
            </p>
          )}
          <p className="mt-3 text-[11px] text-slate-400">
            Diperiksa {fmtWaktu(r.waktuPemeriksaan)}{r.dokter && ` oleh ${r.dokter}`} · dicatat {r.perawat || "—"} · {r.noKunjungan}
          </p>
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
}

export function RiwayatPemeriksaan({
  kunjunganId, isPersisted, versi, demo,
}: { kunjunganId: string; isPersisted: boolean; versi: number; demo: PemeriksaanFisikDTO[] }) {
  const [lingkup, setLingkup] = useState<Lingkup>("kunjungan");
  const [saring, setSaring] = useState<Saring>("semua");
  const [data, setData] = useState<{ kunci: string; rows: PemeriksaanFisikDTO[] } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [ulang, setUlang] = useState(0);
  const kunci = `${lingkup}:${versi}:${ulang}`;

  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    getPemeriksaanFisik(kunjunganId, ac.signal, lingkup)
      .then((rows) => { setData({ kunci, rows }); setGalat(null); })
      .catch((e) => { if (!ac.signal.aborted) setGalat(e instanceof ApiError ? e.message : "Gagal memuat riwayat"); });
    return () => ac.abort();
  }, [isPersisted, kunjunganId, lingkup, kunci]);

  const semua = useMemo(
    () => [...(isPersisted ? data?.rows ?? [] : demo)].sort((a, b) => b.waktuPemeriksaan.localeCompare(a.waktuPemeriksaan)),
    [isPersisted, data, demo],
  );
  const memuat = isPersisted && data?.kunci !== kunci && !galat;
  const tampil = saring === "abnormal" ? semua.filter((r) => jumlahAbnormal(r) > 0) : semua;
  const multiUnit = new Set(semua.map((r) => r.unit)).size > 1 || lingkup === "pasien";

  const hari = useMemo(() => {
    const g = new Map<string, PemeriksaanFisikDTO[]>();
    for (const r of tampil) { const k = kunciHari(r.waktuPemeriksaan); g.set(k, [...(g.get(k) ?? []), r]); }
    return [...g.values()];
  }, [tampil]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {isPersisted && (
          <Segmen<Lingkup> label="Lingkup riwayat" value={lingkup} onChange={setLingkup}
            opsi={[{ value: "kunjungan", label: "Kunjungan ini" }, { value: "pasien", label: "Semua kunjungan pasien" }]} />
        )}
        <Segmen<Saring> label="Saring" value={saring} onChange={setSaring}
          opsi={[{ value: "semua", label: "Semua" }, { value: "abnormal", label: "Ada temuan abnormal", dot: "bg-red-500" }]} />
        <p role="status" className="ml-auto text-xs text-slate-500">
          {memuat ? "Memuat…" : <><span className="tabular-nums">{tampil.length}</span> pemeriksaan</>}
        </p>
      </div>

      {galat ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <CircleAlert aria-hidden="true" className="size-4" /> {galat}
          <Button type="button" variant="outline" size="xs" className="ml-auto" onClick={() => { setGalat(null); setUlang((x) => x + 1); }}>
            <RotateCw aria-hidden="true" /> Coba lagi
          </Button>
        </div>
      ) : memuat ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}</div>
      ) : tampil.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-slate-300 bg-white p-8">
          <EmptyHeader>
            <EmptyMedia variant="icon"><History aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{saring === "abnormal" ? "Tidak ada pemeriksaan dengan temuan abnormal" : "Belum ada pemeriksaan tersimpan"}</EmptyTitle>
            <EmptyDescription className="text-xs">Pemeriksaan yang disimpan dari sub-tab Pemeriksaan akan muncul di sini berurutan waktu.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          {saring === "semua" && <Matriks rows={semua} />}
          {hari.map((grup) => (
            <section key={kunciHari(grup[0].waktuPemeriksaan)} aria-label={fmtHari(grup[0].waktuPemeriksaan)}>
              <h3 className="mb-1.5 text-xs font-semibold text-slate-600">{fmtHari(grup[0].waktuPemeriksaan)}</h3>
              <ul className="space-y-1.5">
                {grup.map((r) => {
                  const idx = semua.indexOf(r);
                  return <Entri key={r.id} r={r} ubah={bandingkan(r, semua[idx + 1])} tampilUnit={multiUnit} terbuka={idx === 0} />;
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
