"use client";

// Audiogram nada murni — konvensi simbol ASHA: AC kanan "O" merah (garis), AC kiri "X" biru (garis),
// BC kanan "<" merah, BC kiri ">" biru (tanpa garis). Sumbu X = frekuensi (oktaf, jarak sama), sumbu Y =
// dB HL (−10 di atas → 120 di bawah). Pita ≤ 20 dB = rentang normal. Grafik dekoratif-informatif; data
// yang sama tersedia sebagai tabel isian di bawahnya (padanan aksesibel).

import { useId } from "react";
import type { DefIsian, IsianAngka, Isian, KonteksPasien, Nilai } from "@/lib/pemeriksaan/penunjang";
import { FREK_AC, FREK_BC, kunciAmbang, rataAmbang, FREK_PTA, type Telinga } from "@/lib/pemeriksaan/penunjang/audiometri";
import { angka, fmt } from "@/lib/pemeriksaan/penunjang/bantu";
import { AngkaField } from "./IsianField";

const W = 520;
const H = 300;
const PAD = { l: 40, r: 16, t: 14, b: 30 };
const Y_MIN = -10;
const Y_MAX = 120;

const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / (FREK_AC.length - 1);
const y = (db: number) => PAD.t + ((db - Y_MIN) * (H - PAD.t - PAD.b)) / (Y_MAX - Y_MIN);
const iFrek = (f: number) => FREK_AC.indexOf(f as (typeof FREK_AC)[number]);
const labelFrek = (f: number) => (f >= 1000 ? `${f / 1000}k` : String(f));

const WARNA: Record<Telinga, string> = { ka: "#dc2626", ki: "#2563eb" };

function titikAc(d: Isian, t: Telinga) {
  return FREK_AC.flatMap((f) => {
    const v = angka(d, kunciAmbang("ac", t, f));
    return v === undefined ? [] : [{ f, v }];
  });
}

function Grafik({ data }: { data: Isian }) {
  const id = useId();
  const ptaKa = rataAmbang(data, "ac", "ka", FREK_PTA);
  const ptaKi = rataAmbang(data, "ac", "ki", FREK_PTA);
  const deskripsi = [
    ptaKa !== undefined ? `PTA kanan ${fmt(ptaKa, 1)} dB HL` : "PTA kanan belum lengkap",
    ptaKi !== undefined ? `PTA kiri ${fmt(ptaKi, 1)} dB HL` : "PTA kiri belum lengkap",
  ].join(", ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-j ${id}-d`} className="h-auto w-full max-w-xl">
      <title id={`${id}-j`}>Audiogram</title>
      <desc id={`${id}-d`}>{deskripsi}. Nilai lengkap ada di tabel isian.</desc>

      {/* Pita normal ≤ 20 dB HL */}
      <rect x={PAD.l} y={y(Y_MIN)} width={W - PAD.l - PAD.r} height={y(20) - y(Y_MIN)} fill="#ecfdf5" />
      {/* Kisi */}
      {Array.from({ length: (Y_MAX - Y_MIN) / 10 + 1 }, (_, i) => Y_MIN + i * 10).map((db) => (
        <g key={db}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(db)} y2={y(db)} stroke={db === 0 ? "#cbd5e1" : "#f1f5f9"} strokeWidth={1} />
          <text x={PAD.l - 6} y={y(db) + 3} textAnchor="end" fontSize={9} fill="#94a3b8" className="tabular-nums">{db}</text>
        </g>
      ))}
      {FREK_AC.map((f, i) => (
        <g key={f}>
          <line x1={x(i)} x2={x(i)} y1={PAD.t} y2={H - PAD.b} stroke="#f1f5f9" strokeWidth={1} />
          <text x={x(i)} y={H - PAD.b + 14} textAnchor="middle" fontSize={9} fill="#64748b">{labelFrek(f)}</text>
        </g>
      ))}
      <text x={W - PAD.r} y={H - 4} textAnchor="end" fontSize={9} fill="#94a3b8">Frekuensi (Hz)</text>
      <text x={10} y={PAD.t + 4} fontSize={9} fill="#94a3b8" transform={`rotate(-90 10 ${PAD.t + 4})`} textAnchor="end">dB HL</text>

      {(["ka", "ki"] as const).map((t) => {
        const ac = titikAc(data, t);
        const warna = WARNA[t];
        return (
          <g key={t}>
            {ac.length > 1 && (
              <polyline
                points={ac.map((p) => `${x(iFrek(p.f))},${y(p.v)}`).join(" ")}
                fill="none" stroke={warna} strokeWidth={2} strokeLinejoin="round"
                strokeDasharray={t === "ki" ? "5 3" : undefined}
              />
            )}
            {ac.map((p) => {
              const cx = x(iFrek(p.f));
              const cy = y(p.v);
              return t === "ka"
                ? <circle key={p.f} cx={cx} cy={cy} r={5} fill="white" stroke={warna} strokeWidth={2} />
                : <path key={p.f} d={`M${cx - 4.5} ${cy - 4.5}L${cx + 4.5} ${cy + 4.5}M${cx + 4.5} ${cy - 4.5}L${cx - 4.5} ${cy + 4.5}`} stroke={warna} strokeWidth={2} strokeLinecap="round" />;
            })}
            {FREK_BC.map((f) => {
              const v = angka(data, kunciAmbang("bc", t, f));
              if (v === undefined) return null;
              // Simbol BC digeser sedikit ke sisi telinga agar tak menimpa simbol AC.
              const cx = x(iFrek(f)) + (t === "ka" ? -11 : 11);
              const cy = y(v);
              const d = t === "ka" ? `M${cx + 4} ${cy - 5}L${cx - 3} ${cy}L${cx + 4} ${cy + 5}` : `M${cx - 4} ${cy - 5}L${cx + 3} ${cy}L${cx - 4} ${cy + 5}`;
              return <path key={f} d={d} fill="none" stroke={warna} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />;
            })}
          </g>
        );
      })}
    </svg>
  );
}

function Legenda() {
  const item = "inline-flex items-center gap-1.5";
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-600" aria-label="Legenda audiogram">
      <li className={item}><span aria-hidden className="font-bold text-red-600">O</span> AC kanan</li>
      <li className={item}><span aria-hidden className="font-bold text-blue-600">X</span> AC kiri</li>
      <li className={item}><span aria-hidden className="font-bold text-red-600">&lt;</span> BC kanan</li>
      <li className={item}><span aria-hidden className="font-bold text-blue-600">&gt;</span> BC kiri</li>
      <li className={item}><span aria-hidden className="size-2.5 rounded-sm bg-emerald-50 ring-1 ring-emerald-200" /> Normal ≤ 20 dB</li>
    </ul>
  );
}

const BARIS: { jalur: "ac" | "bc"; t: Telinga; label: string }[] = [
  { jalur: "ac", t: "ka", label: "AC kanan" },
  { jalur: "ac", t: "ki", label: "AC kiri" },
  { jalur: "bc", t: "ka", label: "BC kanan" },
  { jalur: "bc", t: "ki", label: "BC kiri" },
];

export function Audiogram({
  defs, data, onChange, konteks,
}: {
  defs: DefIsian[];
  data: Isian;
  onChange: (key: string, v: Nilai | undefined) => void;
  konteks: KonteksPasien;
}) {
  const defMap = new Map(defs.map((d) => [d.key, d]));
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-slate-200 bg-white p-2">
        <Grafik data={data} />
        <div className="px-2 pb-1"><Legenda /></div>
      </div>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[34rem] border-separate border-spacing-1 text-[11px]">
          <caption className="sr-only">Ambang dengar per frekuensi (dB HL)</caption>
          <thead>
            <tr>
              <th scope="col" className="w-20 text-left font-medium text-slate-500">dB HL</th>
              {FREK_AC.map((f) => <th key={f} scope="col" className="font-medium tabular-nums text-slate-500">{labelFrek(f)}</th>)}
            </tr>
          </thead>
          <tbody>
            {BARIS.map((b) => (
              <tr key={`${b.jalur}-${b.t}`}>
                <th scope="row" className="text-left font-medium" style={{ color: WARNA[b.t] }}>{b.label}</th>
                {FREK_AC.map((f) => {
                  const def = defMap.get(kunciAmbang(b.jalur, b.t, f)) as IsianAngka | undefined;
                  if (!def) return <td key={f} aria-hidden className="text-center text-slate-300">—</td>;
                  return (
                    <td key={f}>
                      <AngkaField
                        def={{ ...def, satuan: undefined }}
                        value={angka(data, def.key)}
                        onChange={(v) => onChange(def.key, v)}
                        konteks={konteks}
                        ringkas
                        labelTersembunyi
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
