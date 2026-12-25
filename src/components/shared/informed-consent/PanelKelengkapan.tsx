"use client";

// Panel samping (lengket di layar lebar): kelengkapan menurut UU 17/2023 Ps. 293 — tiap butir bisa
// diklik untuk lompat ke isian yang perlu dilengkapi — lalu pratinjau cetak & simpan.

import { Check, CircleDashed, Eye, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import type { FieldIc } from "@/lib/informed-consent/aturanIc";
import type { IsianIc, PeranTtd } from "./icForm";

interface Butir { label: string; ket?: string; field: FieldIc[] }

const DAFTAR: { grup: string; butir: Butir[] }[] = [
  { grup: "Tindakan", butir: [
    { label: "Tindakan & dokter", field: ["tindakan", "dokter", "pemberi"] },
  ] },
  { grup: "Penjelasan (UU 17/2023 Ps. 293)", butir: [
    { label: "Diagnosis", ket: "a", field: ["informasi.diagnosis"] },
    { label: "Indikasi", ket: "b", field: ["informasi.indikasi"] },
    { label: "Tindakan & tujuan", ket: "c", field: ["informasi.tindakan", "informasi.tujuan"] },
    { label: "Risiko & komplikasi", ket: "d", field: ["informasi.risiko", "informasi.komplikasi"] },
    { label: "Alternatif & risikonya", ket: "e", field: ["informasi.alternatif"] },
    { label: "Risiko bila tidak dilakukan", ket: "f", field: ["informasi.risiko_tanpa_tindakan"] },
    { label: "Prognosis", ket: "g", field: ["informasi.prognosis"] },
    { label: "Tata cara", ket: "PMK 290", field: ["informasi.tata_cara"] },
    { label: "Butir tambahan", ket: "opsional", field: ["informasi.dasar_diagnosis", "informasi.biaya", "informasi.lain"] },
  ] },
  { grup: "Persetujuan", butir: [
    { label: "Pemberi persetujuan", field: ["penanda.hubungan", "penanda.nama", "penerjemah"] },
    { label: "Keputusan", field: ["keputusan"] },
    { label: "Saksi tenaga kesehatan", ket: "ayat 8", field: ["saksiPetugas"] },
    { label: "Tanggal & jam", field: ["waktu"] },
  ] },
];

export function PanelKelengkapan({ isian, galat, ulangTtd, onFokus, onPratinjau, onSimpan, sibuk, persisted }: {
  isian: IsianIc;
  galat: Partial<Record<FieldIc, string>>;
  ulangTtd: number;
  onFokus: (f: FieldIc) => void;
  onPratinjau: () => void;
  onSimpan: () => void;
  sibuk: boolean;
  persisted: boolean;
}) {
  const jumlahGalat = Object.keys(galat).length;
  const ttd = (["penanda", "dokter", "saksi"] as PeranTtd[]).filter((p) => isian.ttd[p]).length;
  const menolak = isian.keputusan === "menolak";

  return (
    <aside aria-label="Kelengkapan formulir" className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200 @4xl:sticky @4xl:top-3">
      <div>
        <h3 className="text-[13px] font-semibold text-slate-900">Kelengkapan</h3>
        <p className="text-[11px] text-slate-500">
          {jumlahGalat ? `${jumlahGalat} isian perlu dilengkapi.` : "Semua isian wajib lengkap."}
        </p>
      </div>

      {DAFTAR.map((g) => (
        <div key={g.grup} className="flex flex-col gap-0.5">
          <p className="text-[10.5px] font-medium text-slate-500">{g.grup}</p>
          <ul className="flex flex-col">
            {g.butir.map((b) => {
              const salah = b.field.find((f) => galat[f]);
              const opsional = b.ket === "opsional";
              const ok = !salah;
              return (
                <li key={b.label}>
                  <button
                    type="button"
                    onClick={() => onFokus(salah ?? b.field[0])}
                    className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[12px] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    {ok ? (
                      <Check aria-hidden className={cn("size-3.5 shrink-0", opsional ? "text-slate-400" : "text-emerald-600")} strokeWidth={3} />
                    ) : (
                      <CircleDashed aria-hidden className="size-3.5 shrink-0 text-amber-600" />
                    )}
                    <span className={cn("min-w-0 flex-1", ok ? "text-slate-700" : "font-medium text-slate-900")}>{b.label}</span>
                    {b.ket && <span className="shrink-0 text-[10px] text-slate-400">{b.ket}</span>}
                    <span className="sr-only">{ok ? " — lengkap" : " — perlu dilengkapi"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <p className="rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
        Tanda tangan di layar: <span className="font-medium tabular-nums text-slate-900">{ttd}/3</span>
        {ttd < 3 && <span className="text-slate-500"> · sisanya di cetakan</span>}
      </p>
      {ulangTtd > 0 && (
        <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-950">
          <span className="tabular-nums">{ulangTtd}</span> tanda tangan perlu diulang karena isi formulir berubah.
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-3">
        <Button type="button" variant="outline" size="xs" onClick={onPratinjau}>
          <Eye aria-hidden /> Pratinjau cetak
        </Button>
        <Button
          type="button" size="xs" onClick={onSimpan} disabled={sibuk}
          className={menolak ? "bg-red-700 text-white hover:bg-red-800" : undefined}
        >
          {sibuk ? <Loader2 aria-hidden className="animate-spin" /> : <Save aria-hidden />}
          {sibuk ? "Menyimpan…" : menolak ? "Catat penolakan" : "Simpan persetujuan"}
        </Button>
      </div>
      {!persisted && <p className="text-[10.5px] text-amber-700">Pasien contoh — formulir tidak disimpan ke database.</p>}
    </aside>
  );
}
