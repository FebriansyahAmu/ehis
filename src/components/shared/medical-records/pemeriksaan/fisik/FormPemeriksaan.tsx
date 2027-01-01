"use client";

// Isi form pemeriksaan: Keadaan umum · Pemeriksaan per sistem · Kesimpulan.
// Status gizi = kesan klinis; IMT dari BB/TB terakhir tab TTV hanya ditampilkan sebagai petunjuk.

import { useState, type ReactNode } from "react";
import { CircleAlert, CopyPlus, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/ui/utils";
import {
  GIZI_OPSI, KESADARAN_LABEL, KESADARAN_OPSI, KU_LABEL, KU_OPSI, SISTEM_FISIK, kategoriImt,
  type HasilSistem,
} from "@/lib/pemeriksaan/fisik/katalogFisik";
import { bacaUkuran } from "@/lib/vital/bacaan";
import type { VitalTerkini } from "@/lib/vital/terkini";
import type { FormFisik } from "./fisikForm";
import { SistemBaris } from "./SistemBaris";
import { Bagian, SENTUH, Segmen } from "./fisikUi";

const NADA_KU: Record<string, string> = { Baik: "bg-emerald-500", Sedang: "bg-amber-500", Berat: "bg-red-500" };
const NADA_KESADARAN: Record<string, string> = { Composmentis: "bg-emerald-500", Somnolen: "bg-amber-500", Sopor: "bg-red-500", Koma: "bg-red-500" };

function Medan({ judul, ket, children }: { judul: string; ket?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-slate-600">
        {judul} {ket && <span className="font-normal text-slate-400">· {ket}</span>}
      </p>
      {children}
    </div>
  );
}

export function FormPemeriksaan({
  form, setForm, galat, ttv, bisaSalin, onSalinAbnormal,
}: {
  form: FormFisik;
  setForm: (fn: (f: FormFisik) => FormFisik) => void;
  galat: Record<string, string>;
  ttv: VitalTerkini | null;
  bisaSalin: boolean;
  onSalinAbnormal: () => void;
}) {
  const adaOpsionalTerisi = SISTEM_FISIK.some((d) => d.opsional && form.sistem[d.key]);
  const [tampilOpsional, setTampilOpsional] = useState(adaOpsionalTerisi);
  const daftar = SISTEM_FISIK.filter((d) => !d.opsional || tampilOpsional || form.sistem[d.key]);

  const v = ttv?.vitalSigns;
  const gcs = ttv && bacaUkuran("gcs", ttv);
  const ketGcs = gcs?.nilai
    ? `GCS terakhir ${gcs.nilai}${gcs.rinci ? ` (${gcs.rinci})` : ""}`
    : "derajat pasti = GCS di tab TTV";
  const imt = v?.beratBadan && v?.tinggiBadan ? v.beratBadan / (v.tinggiBadan / 100) ** 2 : null;
  const ketGizi = imt
    ? `IMT ${imt.toLocaleString("id-ID", { maximumFractionDigits: 1 })} · ${kategoriImt(imt).label}`
    : "kesan klinis; BB/TB diisi di tab TTV";

  const diperiksa = Object.keys(form.sistem).length;
  const abnormal = Object.values(form.sistem).filter((h) => h.status === "abnormal").length;

  function setSistem(key: string, h: HasilSistem | undefined) {
    setForm((f) => {
      const sistem = { ...f.sistem };
      if (h) sistem[key] = h; else delete sistem[key];
      return { ...f, sistem };
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Bagian judul="Keadaan umum" ket="Kesan umum saat diperiksa">
        <div className="grid gap-4 @2xl:grid-cols-2">
          <Medan judul="Keadaan umum">
            <Segmen label="Keadaan umum" value={form.ku} onChange={(ku) => setForm((f) => ({ ...f, ku }))}
              opsi={KU_OPSI.map((k) => ({ value: k, label: KU_LABEL[k], dot: NADA_KU[k] }))} />
          </Medan>
          <Medan judul="Kesadaran" ket={ketGcs}>
            <Segmen label="Kesadaran" value={form.kesadaran} onChange={(kesadaran) => setForm((f) => ({ ...f, kesadaran }))}
              opsi={KESADARAN_OPSI.map((k) => ({ value: k, label: KESADARAN_LABEL[k], dot: NADA_KESADARAN[k] }))} />
          </Medan>
          <Medan judul="Status gizi" ket={ketGizi}>
            <Segmen label="Status gizi" value={form.gizi} onChange={(gizi) => setForm((f) => ({ ...f, gizi }))}
              opsi={GIZI_OPSI.map((g) => ({ value: g, label: g }))} />
          </Medan>
          <Medan judul="Orientasi" ket="tekan untuk menandai terganggu">
            <div role="group" aria-label="Orientasi" className="flex flex-wrap gap-1.5">
              {(["waktu", "tempat", "orang"] as const).map((k) => {
                const baik = form.orientasi[k];
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={baik}
                    onClick={() => setForm((f) => ({ ...f, orientasi: { ...f.orientasi, [k]: !f.orientasi[k] } }))}
                    className={cn(
                      SENTUH,
                      "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium capitalize ring-1 outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60",
                      baik ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-red-50 text-red-800 ring-red-300",
                    )}
                  >
                    <span aria-hidden="true" className={cn("size-1.5 rounded-full", baik ? "bg-emerald-500" : "bg-red-500")} />
                    {k} {baik ? "baik" : "terganggu"}
                  </button>
                );
              })}
            </div>
          </Medan>
        </div>
        <div className="mt-4 space-y-1.5">
          <Label htmlFor="pf-generalis" className="text-xs font-medium text-slate-600">
            Catatan keadaan umum <span className="font-normal text-slate-400">· opsional</span>
          </Label>
          <Textarea id="pf-generalis" value={form.catatanGeneralis}
            onChange={(e) => setForm((f) => ({ ...f, catatanGeneralis: e.target.value }))}
            placeholder="Habitus, postur, kesan sakit, alat terpasang (infus, kateter, O₂)…"
            className="min-h-14 text-xs md:text-xs" />
        </div>
      </Bagian>

      <Bagian
        id="pf-sistem"
        judul="Pemeriksaan per sistem"
        ket={<>Tandai hanya yang benar-benar diperiksa · <span className="tabular-nums">{diperiksa}</span> diperiksa{abnormal > 0 && <>, <span className="tabular-nums text-red-700">{abnormal}</span> abnormal</>}</>}
        aksi={
          <div className="flex flex-wrap gap-1.5">
            {bisaSalin && (
              <Button type="button" variant="outline" size="xs" onClick={onSalinAbnormal} title="Salin sistem abnormal pemeriksaan terakhir untuk dinilai ulang">
                <CopyPlus aria-hidden="true" /> Salin temuan abnormal terakhir
              </Button>
            )}
            <Button type="button" variant="ghost" size="xs" aria-pressed={tampilOpsional} onClick={() => setTampilOpsional((x) => !x)}>
              {tampilOpsional ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              {tampilOpsional ? "Sembunyikan opsional" : "Payudara & anorektal"}
            </Button>
          </div>
        }
        className="overflow-hidden"
      >
        {galat.sistem && (
          <p id="sistem-galat" className="-mt-1 mb-3 flex items-center gap-1 text-xs text-red-700">
            <CircleAlert aria-hidden="true" className="size-3.5" /> <span className="sr-only">Galat: </span>{galat.sistem}
          </p>
        )}
        <ul className="-mx-4 -mb-4 divide-y divide-slate-100 border-t border-slate-100">
          {daftar.map((def) => (
            <SistemBaris key={def.key} def={def} nilai={form.sistem[def.key]}
              onChange={(h) => setSistem(def.key, h)} galat={galat[`sistem.${def.key}`]} />
          ))}
        </ul>
      </Bagian>

      <Bagian judul="Kesimpulan pemeriksaan" ket="Ringkasan temuan bermakna — opsional">
        <Textarea aria-label="Kesimpulan pemeriksaan" value={form.kesimpulan}
          onChange={(e) => setForm((f) => ({ ...f, kesimpulan: e.target.value }))}
          placeholder="Mis. tanda kongesti paru dan edema tungkai bilateral, tanpa tanda syok."
          className="min-h-16 text-xs md:text-xs" />
      </Bagian>
    </div>
  );
}
