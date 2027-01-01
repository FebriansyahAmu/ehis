"use client";

// Kolom samping lengket: TTV terakhir (satu sumber: tab TTV, hanya dibaca) · ringkasan isian · simpan.

import { Activity, CircleAlert, Loader2, Save, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { SISTEM_BY_KEY, SISTEM_FISIK } from "@/lib/pemeriksaan/fisik/katalogFisik";
import type { RingkasVitalDTO } from "@/lib/schemas/observation";
import { bacaUkuran, waktuLain } from "@/lib/vital/bacaan";
import { BATAS_FISIK, peringatanVital } from "@/lib/vital/peringatan";
import { TombolBuangIsian } from "@/components/shared/draf/TombolBuangIsian";
import { DRAF_FISIK, type FormFisik } from "./fisikForm";
import { fmtWaktu } from "./fisikUi";

const DITAMPILKAN = ["td", "nadi", "respirasi", "suhu", "spo2", "gcs"] as const;

function Nilai({ label, nilai, satuan, peringatan }: { label: string; nilai: string; satuan?: string; peringatan?: boolean }) {
  return (
    <div className={cn("rounded-md px-2 py-1.5", peringatan ? "bg-amber-50" : "bg-slate-50")}>
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className={cn("text-sm font-semibold tabular-nums", peringatan ? "text-amber-800" : "text-slate-800")}>
        {nilai}{satuan && <span className="ml-0.5 text-[11px] font-normal text-slate-500">{satuan}</span>}
        {peringatan && <span className="sr-only"> (di luar rentang biasa)</span>}
      </dd>
    </div>
  );
}

export function PanelSamping({
  ttv, ttvMemuat, ttvGalat, form, galatList, simpan, sibuk, bisaSimpan, berubah, onReset, onLompat,
}: {
  ttv: RingkasVitalDTO | null;
  ttvMemuat: boolean;
  ttvGalat: string | null;
  form: FormFisik;
  galatList: { kunci: string; pesan: string }[];
  simpan: () => void;
  sibuk: boolean;
  bisaSimpan: boolean;
  berubah: boolean;
  onReset: () => void;
  onLompat: (kunci: string) => void;
}) {
  const { terkini, terakhir, acuan } = ttv ?? {};
  const entri = Object.entries(form.sistem);
  const abnormal = entri.filter(([, h]) => h.status === "abnormal");
  const normal = entri.filter(([, h]) => h.status === "normal").length;
  const wajib = Math.max(SISTEM_FISIK.filter((d) => !d.opsional).length, entri.length);

  return (
    <aside aria-label="Ringkasan pemeriksaan" className="flex flex-col gap-3 @4xl:sticky @4xl:top-3">
      <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          <Activity aria-hidden="true" className="size-4 text-sky-600" /> TTV terakhir
        </h3>
        {ttvMemuat ? (
          <p className="mt-2 text-xs text-slate-400">Memuat…</p>
        ) : ttvGalat && !ttv ? (
          <p className="mt-2 text-xs text-rose-700">TTV belum bisa dimuat. {ttvGalat}</p>
        ) : !terkini || !terakhir ? (
          <p className="mt-2 text-xs text-slate-500">Belum ada TTV. Tanda vital dicatat di tab TTV, tidak di sini.</p>
        ) : (
          <>
            <p className="mt-0.5 text-[11px] text-slate-500">{fmtWaktu(terakhir.waktuObservasi)} · {terakhir.perawat || "—"}</p>
            <dl className="mt-2 grid grid-cols-3 gap-1.5">
              {DITAMPILKAN.map((ukuran) => {
                const { singkat, nilai, satuan, alasan, waktu } = bacaUkuran(ukuran, terkini);
                const { tingkat } = peringatanVital(ukuran, terkini, BATAS_FISIK, acuan?.kelompok ?? null);
                return (
                  <Nilai
                    key={ukuran}
                    label={[singkat, waktuLain(waktu, terakhir.waktuObservasi)].filter(Boolean).join(" ")}
                    nilai={nilai ?? (alasan ? "TN" : "—")}
                    satuan={nilai === null || ukuran === "gcs" ? undefined : satuan}
                    peringatan={tingkat === "waspada" || tingkat === "kritis"}
                  />
                );
              })}
            </dl>
          </>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-800">Isian ini</h3>
        <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-slate-100" role="img"
          aria-label={`${normal} normal, ${abnormal.length} abnormal, dari ${wajib} sistem`}>
          <span className="bg-emerald-500" style={{ width: `${(normal / wajib) * 100}%` }} />
          <span className="bg-red-500" style={{ width: `${(abnormal.length / wajib) * 100}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-slate-600">
          <span className="tabular-nums font-medium">{entri.length}</span> sistem diperiksa ·{" "}
          <span className="tabular-nums">{normal}</span> normal ·{" "}
          <span className={cn("tabular-nums", abnormal.length > 0 && "font-medium text-red-700")}>{abnormal.length}</span> abnormal
        </p>
        {abnormal.length > 0 && (
          <ul className="mt-2 space-y-1">
            {abnormal.map(([k]) => (
              <li key={k}>
                <button type="button" onClick={() => onLompat(`sistem.${k}`)}
                  className="flex w-full items-center gap-1.5 rounded px-1 text-left text-xs text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-500">
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-red-500" />
                  {SISTEM_BY_KEY.get(k)?.label ?? k}
                </button>
              </li>
            ))}
          </ul>
        )}
        {galatList.length > 0 && (
          <div role="alert" className="mt-3 rounded-md bg-red-50 px-2 py-1.5">
            <p className="flex items-center gap-1 text-xs font-medium text-red-800">
              <CircleAlert aria-hidden="true" className="size-3.5" /> {galatList.length} isian perlu diperbaiki
            </p>
            <ul className="mt-1 space-y-0.5">
              {galatList.map((g) => (
                <li key={g.kunci}>
                  <button type="button" onClick={() => onLompat(g.kunci)} className="text-left text-xs text-red-700 underline-offset-2 hover:underline">
                    {g.pesan}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="flex flex-col gap-1.5">
        <Button type="button" size="sm" onClick={simpan} disabled={sibuk || !bisaSimpan}>
          {sibuk ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Save aria-hidden="true" />}
          {sibuk ? "Menyimpan…" : "Simpan pemeriksaan"}
        </Button>
        {berubah && !sibuk && (
          <TombolBuangIsian
            judul="Kosongkan pemeriksaan fisik?"
            isian={[DRAF_FISIK.nama]}
            labelBuang="Kosongkan"
            onBuang={onReset}
            className="self-center text-slate-600"
          >
            <Undo2 aria-hidden="true" /> Kosongkan isian
          </TombolBuangIsian>
        )}
        <p className="text-center text-[11px] text-slate-400">Ctrl/⌘ + Enter untuk menyimpan</p>
      </div>
    </aside>
  );
}
