"use client";

// Sub-tab Asupan makan: matriks waktu makan × hari (7 hari, bisa digeser). Sel = porsi dihabiskan
// (estimasi visual Comstock 6 titik); klik sel → popover isi porsi + alasan tidak habis.
// Baris bawah = rata-rata makan utama per hari. Asupan < 50% beberapa hari berturut-turut →
// peringatan agar dievaluasi dietisien (pertimbangkan suplemen oral/enteral).

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, TriangleAlert, Trash2, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";
import { localYmd } from "@/lib/time/localTime";
import {
  ALASAN_TIDAK_HABIS, PORSI, PORSI_LABEL, WAKTU_MAKAN, hariAsupanRendahBeruntun, nadaAsupan, rataHarian,
  ALASAN_LABEL, type AlasanKey, type WaktuMakan,
} from "@/lib/gizi/katalogGizi";
import type { AsupanDTO, AsupanInput } from "@/lib/schemas/gizi/giziNutrisi";
import { ChipPilih, LABEL_ASUPAN, Lencana, NADA_ASUPAN, NADA_TITIK, SENTUH, kelasPorsi } from "./giziUi";

const FMT_HARI = new Intl.DateTimeFormat("id-ID", { weekday: "short" });
const FMT_TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
function tglDari(ymd: string) { const [y, m, d] = ymd.split("-").map(Number); return new Date(y, m - 1, d); }
function geser(ymd: string, n: number) { const d = tglDari(ymd); d.setDate(d.getDate() + n); return localYmd(d); }

function EditorSel({
  tanggal, waktu, nilai, onSimpan, onHapus, onSelesai,
}: {
  tanggal: string; waktu: WaktuMakan; nilai: AsupanDTO | undefined;
  onSimpan: (v: AsupanInput) => Promise<boolean>;
  onHapus: () => Promise<boolean>;
  onSelesai: () => void;
}) {
  const [persen, setPersen] = useState<number | null>(nilai?.persen ?? null);
  const [alasan, setAlasan] = useState<AlasanKey[]>(nilai?.alasan ?? []);
  const [catatan, setCatatan] = useState(nilai?.catatan ?? "");
  const [sibuk, setSibuk] = useState(false);

  async function jalankan(fn: () => Promise<boolean>) {
    setSibuk(true);
    const ok = await fn();
    setSibuk(false);
    if (ok) onSelesai();
  }

  const label = `${WAKTU_MAKAN.find((w) => w.key === waktu)?.label}, ${FMT_TGL.format(tglDari(tanggal))}`;
  return (
    <div className="grid gap-3">
      <p className="text-xs font-semibold text-slate-800">{label}</p>
      <div role="group" aria-label="Porsi dihabiskan" className="grid grid-cols-3 gap-1">
        {PORSI.map((p) => (
          <button
            key={p.nilai} type="button" aria-pressed={persen === p.nilai} onClick={() => setPersen(p.nilai)}
            className={cn(
              SENTUH,
              "flex flex-col items-start rounded-md px-2 py-1 text-left ring-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
              persen === p.nilai ? kelasPorsi(p.nilai) : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-300",
            )}
          >
            <span className="text-xs font-medium">{p.label}</span>
            <span className="text-[10px] opacity-75">{p.ket}</span>
          </button>
        ))}
      </div>
      {persen !== null && persen < 100 && (
        <div className="grid gap-1.5">
          <span className="text-[11px] font-medium text-slate-600">Alasan tidak habis</span>
          <div className="flex flex-wrap gap-1">
            {ALASAN_TIDAK_HABIS.map((a) => (
              <ChipPilih key={a.key} aktif={alasan.includes(a.key)}
                disabled={!alasan.includes(a.key) && alasan.length >= 4}
                onClick={() => setAlasan((p) => (p.includes(a.key) ? p.filter((x) => x !== a.key) : [...p, a.key]))}>
                {a.label}
              </ChipPilih>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-1">
        <label htmlFor={`asupan-catatan-${tanggal}-${waktu}`} className="text-[11px] font-medium text-slate-600">Catatan</label>
        <Input id={`asupan-catatan-${tanggal}-${waktu}`} className="h-7 text-xs" maxLength={300} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Opsional" />
      </div>
      <div className="flex items-center justify-between gap-2">
        {nilai ? (
          <Button type="button" size="xs" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-800" disabled={sibuk} onClick={() => jalankan(onHapus)}>
            <Trash2 />Hapus
          </Button>
        ) : <span />}
        <Button type="button" size="xs" disabled={sibuk || persen === null}
          onClick={() => persen !== null && jalankan(() => onSimpan({ tanggal, waktu, persen, alasan: persen === 100 ? [] : alasan, catatan: catatan.trim() || undefined }))}>
          {sibuk && <Spinner className="size-3" />}Simpan
        </Button>
      </div>
      {nilai && <p className="text-[10px] text-slate-500">Terakhir dicatat {nilai.pencatat}</p>}
    </div>
  );
}

export function AsupanMakanPane({
  asupan, bisaUbah, onSimpan, onHapus,
}: {
  asupan: AsupanDTO[];
  bisaUbah: boolean;
  onSimpan: (v: AsupanInput) => Promise<boolean>;
  onHapus: (tanggal: string, waktu: WaktuMakan) => Promise<boolean>;
}) {
  const hariIni = localYmd(new Date());
  const [akhir, setAkhir] = useState(hariIni);
  const [buka, setBuka] = useState<string | null>(null);
  const hari = useMemo(() => Array.from({ length: 7 }, (_, i) => geser(akhir, i - 6)), [akhir]);
  const peta = useMemo(() => new Map(asupan.map((a) => [`${a.tanggal}|${a.waktu}`, a])), [asupan]);
  const harian = useMemo(() => rataHarian(asupan), [asupan]);
  const beruntun = useMemo(() => hariAsupanRendahBeruntun(harian), [harian]);
  const sekarangTerlihat = akhir >= hariIni;

  return (
    <div className="grid gap-3">
      {beruntun >= 2 && (
        <div role="status" className={cn("flex items-start gap-2 rounded-lg px-3 py-2 text-xs ring-1",
          beruntun >= 3 ? "bg-red-50 text-red-900 ring-red-200" : "bg-amber-50 text-amber-900 ring-amber-200")}>
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <p>
            Rata-rata makan utama &lt; 50% selama <strong className="tabular-nums">{beruntun} hari</strong> berturut-turut.
            {beruntun >= 3 ? " Minta evaluasi dietisien dan pertimbangkan suplemen oral atau nutrisi enteral." : " Pantau ketat dan cari penyebabnya."}
          </p>
        </div>
      )}

      <section aria-labelledby="asupan-judul" className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
          <div>
            <h3 id="asupan-judul" className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <UtensilsCrossed className="size-3.5 text-slate-500" aria-hidden="true" />Porsi makan dihabiskan
            </h3>
            <p className="text-xs text-slate-500">Estimasi visual sisa makanan (Comstock). {bisaUbah ? "Klik sel untuk mencatat." : ""}</p>
          </div>
          <div className="flex items-center gap-1">
            <Button size="icon-xs" variant="outline" aria-label="7 hari sebelumnya" onClick={() => setAkhir((a) => geser(a, -7))}><ChevronLeft /></Button>
            <span className="min-w-28 text-center text-xs text-slate-600 tabular-nums">{FMT_TGL.format(tglDari(hari[0]))} – {FMT_TGL.format(tglDari(hari[6]))}</span>
            <Button size="icon-xs" variant="outline" aria-label="7 hari berikutnya" disabled={sekarangTerlihat} onClick={() => setAkhir((a) => { const n = geser(a, 7); return n > hariIni ? hariIni : n; })}><ChevronRight /></Button>
            {!sekarangTerlihat && <Button size="xs" variant="ghost" onClick={() => setAkhir(hariIni)}>Hari ini</Button>}
          </div>
        </header>

        <div tabIndex={0} role="region" aria-labelledby="asupan-judul" className="relative overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500/50">
          <table className="w-full min-w-160 border-separate border-spacing-0 text-xs">
            <caption className="sr-only">Porsi makan dihabiskan per waktu makan, {FMT_TGL.format(tglDari(hari[0]))} sampai {FMT_TGL.format(tglDari(hari[6]))}</caption>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 w-32 bg-white px-3 py-2 text-left font-medium text-slate-500">Waktu makan</th>
                {hari.map((t) => (
                  <th key={t} scope="col" className={cn("px-1 py-2 text-center font-medium", t === hariIni ? "text-emerald-800" : "text-slate-500")}>
                    <span className="block text-[11px] capitalize">{FMT_HARI.format(tglDari(t))}</span>
                    <span className="block tabular-nums">{FMT_TGL.format(tglDari(t))}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {WAKTU_MAKAN.map((w) => (
                <tr key={w.key}>
                  <th scope="row" className="sticky left-0 z-10 border-t border-slate-100 bg-white px-3 py-1.5 text-left font-medium text-slate-700">
                    {w.label}{!w.utama && <span className="block text-[10px] font-normal text-slate-400">tidak dihitung rata-rata</span>}
                  </th>
                  {hari.map((t) => {
                    const k = `${t}|${w.key}`;
                    const v = peta.get(k);
                    const masaDepan = t > hariIni;
                    const isiSel = v ? (
                      <>
                        <span className="font-semibold tabular-nums">{v.persen}%</span>
                        <span className="sr-only"> ({PORSI_LABEL[v.persen]}{v.alasan.length ? `, ${v.alasan.map((a) => ALASAN_LABEL[a]).join(", ")}` : ""})</span>
                        {v.alasan.length > 0 && <span aria-hidden="true" className="absolute top-1 right-1 size-1.5 rounded-full bg-current opacity-60" />}
                      </>
                    ) : <span className="text-slate-300" aria-label="Belum dicatat">—</span>;
                    const kelas = cn(
                      "relative flex h-9 w-full items-center justify-center rounded-md ring-1",
                      v ? kelasPorsi(v.persen) : "bg-slate-50/60 ring-slate-100",
                    );
                    return (
                      <td key={t} className="border-t border-slate-100 px-1 py-1">
                        {!bisaUbah || masaDepan ? <div className={cn(kelas, masaDepan && "opacity-40")}>{isiSel}</div> : (
                          <Popover open={buka === k} onOpenChange={(o) => setBuka(o ? k : null)}>
                            <PopoverTrigger asChild>
                              <button type="button" aria-label={`${w.label} ${FMT_TGL.format(tglDari(t))}: ${v ? `${v.persen}%` : "belum dicatat"}. Ubah`}
                                className={cn(kelas, "transition-colors outline-none hover:ring-slate-300 focus-visible:ring-2 focus-visible:ring-emerald-500/60")}>
                                {isiSel}
                              </button>
                            </PopoverTrigger>
                            <PopoverContent data-accent="emerald" className="w-80" align="center">
                              <EditorSel tanggal={t} waktu={w.key} nilai={v} onSimpan={onSimpan} onHapus={() => onHapus(t, w.key)} onSelesai={() => setBuka(null)} />
                            </PopoverContent>
                          </Popover>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="sticky left-0 z-10 border-t border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-700">Rata-rata utama</th>
                {hari.map((t) => {
                  const h = harian.get(t);
                  const nada = h ? NADA_ASUPAN[nadaAsupan(h.rata)] : null;
                  return (
                    <td key={t} className="border-t border-slate-200 bg-slate-50 px-1 py-2 text-center">
                      {h && nada ? (
                        <span className="inline-flex flex-col items-center gap-1">
                          <span className="flex h-8 w-2 flex-col justify-end overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
                            <span className={cn("block w-full rounded-full", NADA_TITIK[nada])} style={{ height: `${Math.max(h.rata, 4)}%` }} />
                          </span>
                          <span className="font-semibold text-slate-800 tabular-nums">{h.rata}%</span>
                          <span className="sr-only">{LABEL_ASUPAN[nadaAsupan(h.rata)]}, {h.tercatat} dari 3 makan utama tercatat</span>
                        </span>
                      ) : <span className="text-slate-300">—</span>}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>

        <footer className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
          <span>Rata-rata:</span>
          <Lencana nada="aman">≥ 75% cukup</Lencana>
          <Lencana nada="waspada">50–74% kurang</Lencana>
          <Lencana nada="bahaya">&lt; 50% buruk</Lencana>
          <span className="flex items-center gap-1"><span aria-hidden="true" className="size-1.5 rounded-full bg-slate-500" />ada alasan tidak habis</span>
        </footer>
      </section>
    </div>
  );
}
