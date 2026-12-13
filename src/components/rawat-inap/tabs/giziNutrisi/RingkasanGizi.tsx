"use client";

// Sub-tab Ringkasan: ubin status + alur PAGT (skrining → asesmen → diagnosis → intervensi → monev)
// + daftar hal yang perlu ditindaklanjuti. Tiap butir membuka sub-tab terkait.

import { Activity, ArrowRight, CircleCheck, CircleDashed, ClipboardList, Salad, Scale, ShieldAlert, TriangleAlert, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { localYmd } from "@/lib/time/localTime";
import { kategoriImt } from "@/lib/pemeriksaan/fisik/katalogFisik";
import { hariAsupanRendahBeruntun, hitungImt, nadaAsupan, rataHarian, selisihHari } from "@/lib/gizi/katalogGizi";
import type { AsesmenGiziDTO } from "@/lib/api/asesmenMedis/asesmenGizi";
import type { GiziNutrisiDTO } from "@/lib/schemas/gizi/giziNutrisi";
import { LABEL_ASUPAN, Lencana, NADA_ASUPAN, NADA_TITIK, Ubin, labelDiet, type Nada } from "./giziUi";

export type SubGizi = "ringkasan" | "instruksi" | "asuhan" | "asupan";

const RISIKO: Record<AsesmenGiziDTO["risk"], { label: string; nada: Nada }> = {
  low: { label: "Risiko rendah", nada: "aman" },
  mid: { label: "Risiko sedang", nada: "waspada" },
  high: { label: "Risiko tinggi", nada: "bahaya" },
};
const FMT_HARI = new Intl.DateTimeFormat("id-ID", { weekday: "short" });

interface Tindak { nada: Nada; teks: string; sub: SubGizi; aksi: string }

export function RingkasanGizi({
  data, skrining, bb, tb, onBuka,
}: {
  data: GiziNutrisiDTO;
  skrining: AsesmenGiziDTO | null;
  bb: number | null;
  tb: number | null;
  onBuka: (s: SubGizi) => void;
}) {
  const hariIni = localYmd(new Date());
  const aktif = data.instruksi.find((i) => i.status === "aktif") ?? null;
  const asuhan = data.asuhan[0] ?? null;
  const harian = rataHarian(data.asupan);
  const beruntun = hariAsupanRendahBeruntun(harian);
  const imt = hitungImt(bb, tb);
  const katImt = imt ? kategoriImt(imt) : null;
  const tglSkrining = skrining ? localYmd(skrining.createdAt) : null;
  const umurSkrining = tglSkrining ? selisihHari(tglSkrining, hariIni) : null;
  const tujuh = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return localYmd(d); });
  const kemarinAtauHariIni = harian.get(hariIni) ?? harian.get(tujuh[5]);

  const langkah = [
    { label: "Skrining", ket: skrining ? RISIKO[skrining.risk].label : "Belum ada", selesai: !!skrining, sub: null },
    { label: "Asesmen", ket: asuhan ? "Tercatat" : skrining?.risk === "low" ? "Tidak wajib" : "Belum ada", selesai: !!asuhan || skrining?.risk === "low", sub: "asuhan" as const },
    { label: "Diagnosis", ket: asuhan ? `${asuhan.diagnosis.length} diagnosis` : "—", selesai: !!asuhan?.diagnosis.length, sub: "asuhan" as const },
    { label: "Intervensi", ket: aktif ? (aktif.puasa ? "Puasa" : "Diet berlaku") : "Belum ada instruksi", selesai: !!aktif, sub: "instruksi" as const },
    { label: "Monev", ket: harian.size ? `${harian.size} hari tercatat` : "Belum ada", selesai: harian.has(hariIni), sub: "asupan" as const },
  ];

  const tindak: Tindak[] = [];
  if (!aktif) tindak.push({ nada: "bahaya", teks: "Belum ada instruksi diet yang berlaku.", sub: "instruksi", aksi: "Buat instruksi" });
  if (!skrining) tindak.push({ nada: "waspada", teks: "Skrining gizi belum dilakukan (tab Asesmen Awal → Skrining).", sub: "ringkasan", aksi: "" });
  else if (umurSkrining !== null && umurSkrining >= 7) tindak.push({ nada: "waspada", teks: `Skrining gizi terakhir ${umurSkrining} hari lalu — ulangi skrining tiap 7 hari rawat.`, sub: "ringkasan", aksi: "" });
  if (skrining && skrining.risk !== "low" && !asuhan) tindak.push({ nada: "bahaya", teks: "Skrining berisiko, asesmen gizi lengkap oleh dietisien belum ada.", sub: "asuhan", aksi: "Tulis asuhan" });
  if (beruntun >= 3) tindak.push({ nada: "bahaya", teks: `Asupan makan utama < 50% selama ${beruntun} hari berturut-turut.`, sub: "asupan", aksi: "Lihat asupan" });
  const evaluasi = asuhan?.evaluasiTanggal ?? null;
  if (evaluasi && evaluasi <= hariIni && data.asuhan.every((x) => localYmd(x.waktu) < evaluasi)) {
    tindak.push({ nada: "waspada", teks: "Jadwal evaluasi asuhan gizi sudah tiba.", sub: "asuhan", aksi: "Tulis evaluasi" });
  }
  if (aktif && !aktif.puasa && !harian.has(hariIni)) tindak.push({ nada: "info", teks: "Asupan makan hari ini belum dicatat.", sub: "asupan", aksi: "Catat asupan" });

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        <Ubin ikon={Salad} label="Instruksi diet" nada={aktif ? (aktif.puasa ? "waspada" : "aman") : "bahaya"}
          nilai={aktif ? labelDiet(aktif) : "Belum ada"} ket={aktif ? `oleh ${aktif.pemberi}` : "Perlu order diet"} onClick={() => onBuka("instruksi")} />
        <Ubin ikon={ShieldAlert} label="Skrining (MUST)" nada={skrining ? RISIKO[skrining.risk].nada : "netral"}
          nilai={skrining ? `Skor ${skrining.total} · ${RISIKO[skrining.risk].label}` : "Belum ada"}
          ket={umurSkrining !== null ? (umurSkrining === 0 ? "Hari ini" : `${umurSkrining} hari lalu`) : "Diisi di Asesmen Awal"} />
        <Ubin ikon={ClipboardList} label="Status gizi (GLIM)" nada={asuhan ? (asuhan.malnutrisi ? (asuhan.keparahan === "berat" ? "bahaya" : "waspada") : "aman") : "netral"}
          nilai={asuhan ? (asuhan.malnutrisi ? `Malnutrisi ${asuhan.keparahan ?? ""}` : "Tidak malnutrisi") : "Belum dinilai"}
          ket={asuhan ? asuhan.petugas : "Asesmen oleh dietisien"} onClick={() => onBuka("asuhan")} />
        <Ubin ikon={UtensilsCrossed} label="Asupan terakhir" nada={kemarinAtauHariIni ? NADA_ASUPAN[nadaAsupan(kemarinAtauHariIni.rata)] : "netral"}
          nilai={kemarinAtauHariIni ? `${kemarinAtauHariIni.rata}% · ${LABEL_ASUPAN[nadaAsupan(kemarinAtauHariIni.rata)]}` : "Belum dicatat"}
          ket={katImt && imt ? `IMT ${imt.toLocaleString("id-ID")} · ${katImt.label}` : "Rata-rata makan utama"} onClick={() => onBuka("asupan")} />
      </div>

      <div className="grid gap-4 @4xl:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="alur-pagt" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 id="alur-pagt" className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"><Activity className="size-3.5 text-slate-500" aria-hidden="true" />Alur asuhan gizi</h3>
          <p className="text-xs text-slate-500">Proses Asuhan Gizi Terstandar (PAGT)</p>
          <ol className="mt-3 grid gap-2 sm:grid-cols-5">
            {langkah.map((l, i) => {
              const sub = l.sub;
              const isi = (
                <>
                  <span className="flex items-center gap-1.5">
                    {l.selesai ? <CircleCheck className="size-3.5 text-emerald-600" aria-hidden="true" /> : <CircleDashed className="size-3.5 text-slate-400" aria-hidden="true" />}
                    <span className="text-xs font-semibold text-slate-800">{i + 1}. {l.label}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-slate-500">{l.ket}</span>
                  <span className="sr-only">{l.selesai ? "selesai" : "belum"}</span>
                </>
              );
              const kelas = cn("block w-full rounded-lg px-2.5 py-2 text-left ring-1", l.selesai ? "bg-emerald-50/60 ring-emerald-200" : "bg-slate-50 ring-slate-200");
              return (
                <li key={l.label}>
                  {sub ? (
                    <button type="button" onClick={() => onBuka(sub)} className={cn(kelas, "transition-colors outline-none hover:ring-slate-300 focus-visible:ring-2 focus-visible:ring-emerald-500/60")}>{isi}</button>
                  ) : <div className={kelas}>{isi}</div>}
                </li>
              );
            })}
          </ol>

          <div className="mt-4">
            <p className="text-xs font-medium text-slate-700">Rata-rata makan utama, 7 hari</p>
            <ul className="mt-2 grid grid-cols-7 items-end gap-2" aria-label="Rata-rata makan utama 7 hari terakhir">
              {tujuh.map((t) => {
                const h = harian.get(t);
                const nada = h ? NADA_ASUPAN[nadaAsupan(h.rata)] : null;
                const [y, m, d] = t.split("-").map(Number);
                return (
                  <li key={t} className="flex flex-col items-center gap-1">
                    <span className="flex h-14 w-full max-w-7 flex-col justify-end overflow-hidden rounded-md bg-slate-100" aria-hidden="true">
                      {h && nada && <span className={cn("w-full rounded-md", NADA_TITIK[nada])} style={{ height: `${Math.max(h.rata, 4)}%` }} />}
                    </span>
                    <span className="text-[11px] font-medium text-slate-700 tabular-nums">{h ? `${h.rata}%` : "—"}</span>
                    <span className="text-[10px] text-slate-500 capitalize">{FMT_HARI.format(new Date(y, m - 1, d))}</span>
                    <span className="sr-only">{t}: {h ? `${h.rata} persen` : "belum dicatat"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section aria-labelledby="perlu-tindak" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 id="perlu-tindak" className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <TriangleAlert className="size-3.5 text-slate-500" aria-hidden="true" />Perlu ditindaklanjuti
            {tindak.length > 0 && <Lencana nada={tindak.some((t) => t.nada === "bahaya") ? "bahaya" : "waspada"} titik={false}><span className="tabular-nums">{tindak.length}</span></Lencana>}
          </h3>
          {tindak.length === 0 ? (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-emerald-800"><CircleCheck className="size-3.5" aria-hidden="true" />Semua langkah asuhan gizi terkini sudah tercatat.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {tindak.map((t) => (
                <li key={t.teks} className="flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                  <span aria-hidden="true" className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", NADA_TITIK[t.nada])} />
                  <span className="min-w-0 flex-1 text-xs text-slate-700">{t.teks}</span>
                  {t.aksi && <Button size="xs" variant="ghost" className="h-5 shrink-0 px-1.5 text-[11px]" onClick={() => onBuka(t.sub)}>{t.aksi}<ArrowRight /></Button>}
                </li>
              ))}
            </ul>
          )}
          {(bb || tb) && (
            <p className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <Scale className="size-3" aria-hidden="true" />Antropometri dari TTV terakhir: {bb ? `BB ${bb.toLocaleString("id-ID")} kg` : ""}{bb && tb ? " · " : ""}{tb ? `TB ${tb.toLocaleString("id-ID")} cm` : ""}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
