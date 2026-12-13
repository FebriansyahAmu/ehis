"use client";

// Kartu risiko rawat ulang / kematian 30 hari — indeks LACE (van Walraven dkk., CMAJ 2010).
// L (lama rawat) dihitung otomatis; A (masuk darurat) disarankan dari asal masuk (IGD); C (Charlson)
// dari daftar komorbid; E (kunjungan IGD 6 bulan) diisi petugas. Skor ≥ 10 = risiko tinggi.

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { KOMORBID_CHARLSON, type LaceInput } from "@/lib/discharge/katalogDischarge";
import { LABEL_RISIKO, NADA_RISIKO, type AnalisisDP } from "./analisisDP";
import { Bagian, ChipPilih, Lencana, LabelIsian, PilihSatu, SENTUH } from "./dpUi";

export function LaceKartu({
  lace, an, asalIgd, bisaUbah, onChange,
}: {
  lace: LaceInput;
  an: AnalisisDP;
  /** Saran dari rantai admisi (null = tidak terdeteksi). */
  asalIgd: boolean | null;
  bisaUbah: boolean;
  onChange: (v: LaceInput) => void;
}) {
  const s = an.lace;
  const set = (p: Partial<LaceInput>) => onChange({ ...lace, ...p });
  const toggle = (k: string) => set({ komorbid: lace.komorbid.includes(k) ? lace.komorbid.filter((x) => x !== k) : [...lace.komorbid, k] });
  const igd = lace.kunjunganIgd;

  const komponen = [
    { k: "L", nama: "Lama rawat", poin: s.L, ket: `${an.lamaRawat} hari` },
    { k: "A", nama: "Masuk darurat", poin: s.A, ket: lace.darurat === null ? "Belum ditentukan" : lace.darurat ? "Ya" : "Tidak" },
    { k: "C", nama: "Komorbid (Charlson)", poin: s.C, ket: `Skor ${s.charlson}${s.charlson >= 4 ? " → 5 poin" : ""}` },
    { k: "E", nama: "Kunjungan IGD 6 bln", poin: s.E, ket: igd === null ? "Belum diisi" : `${igd} kali` },
  ];

  return (
    <Bagian
      id="dp-lace"
      judul="Risiko rawat ulang 30 hari (LACE)"
      ket="Skor 0–19 · ≥ 10 = risiko tinggi: libatkan MPP, perkuat edukasi, kontak pasca pulang"
      aksi={s.lengkap
        ? <Lencana nada={NADA_RISIKO[s.risiko]}>LACE {s.total} · {LABEL_RISIKO[s.risiko]}</Lencana>
        : <Lencana nada="netral">Belum lengkap</Lencana>}
    >
      <div className="grid gap-4">
        <dl className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
          {komponen.map((c) => (
            <div key={c.k} className="rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-100">
              <dt className="flex items-center justify-between text-[11px] text-slate-500">
                <span><span className="font-semibold text-slate-700">{c.k}</span> · {c.nama}</span>
              </dt>
              <dd className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">{c.poin}<span className="text-xs font-normal text-slate-400"> poin</span></dd>
              <dd className="truncate text-[11px] text-slate-500">{c.ket}</dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-4 @2xl:grid-cols-2">
          <div className="grid content-start gap-1.5">
            <LabelIsian id="dp-lace-a">Masuk melalui jalur darurat (IGD)?</LabelIsian>
            <PilihSatu
              labelId="dp-lace-a"
              disabled={!bisaUbah}
              value={lace.darurat === null ? "" : lace.darurat ? "ya" : "tidak"}
              onChange={(v) => set({ darurat: v === "ya" })}
              opsi={[{ value: "ya", label: "Ya (+3)" }, { value: "tidak", label: "Tidak / terencana" }]}
            />
            {asalIgd !== null && lace.darurat === null && (
              <p className="text-[11px] text-sky-700">
                Terdeteksi dari rantai admisi: {asalIgd ? "masuk lewat IGD" : "masuk dari poliklinik"}.{" "}
                <button type="button" disabled={!bisaUbah} onClick={() => set({ darurat: asalIgd })} className="font-medium underline underline-offset-2 hover:text-sky-900">Pakai</button>
              </p>
            )}
          </div>

          <div className="grid content-start gap-1.5">
            <LabelIsian id="dp-lace-e">Kunjungan IGD dalam 6 bulan sebelum masuk</LabelIsian>
            <div role="group" aria-labelledby="dp-lace-e" className="inline-flex w-fit items-center gap-1">
              <Button type="button" size="icon-xs" variant="outline" className={SENTUH} aria-label="Kurangi" disabled={!bisaUbah || !igd} onClick={() => set({ kunjunganIgd: Math.max(0, (igd ?? 0) - 1) })}>
                <Minus className="size-3" aria-hidden="true" />
              </Button>
              <output aria-live="polite" className={cn("min-w-10 text-center text-sm font-semibold tabular-nums", igd === null ? "text-slate-400" : "text-slate-900")}>
                {igd ?? "—"}
              </output>
              <Button type="button" size="icon-xs" variant="outline" className={SENTUH} aria-label="Tambah" disabled={!bisaUbah || (igd ?? 0) >= 20} onClick={() => set({ kunjunganIgd: (igd ?? -1) + 1 })}>
                <Plus className="size-3" aria-hidden="true" />
              </Button>
              {igd === null && (
                <Button type="button" size="xs" variant="ghost" disabled={!bisaUbah} onClick={() => set({ kunjunganIgd: 0 })}>Tidak ada</Button>
              )}
            </div>
            <p className="text-[11px] text-slate-500">Tidak termasuk kunjungan IGD episode ini. Maks. 4 poin.</p>
          </div>
        </div>

        <fieldset className="grid gap-1.5">
          <legend className="text-xs font-medium text-slate-700">Komorbid (indeks Charlson versi LACE)</legend>
          <div className="flex flex-wrap gap-1.5">
            {KOMORBID_CHARLSON.map((k) => (
              <ChipPilih key={k.key} aktif={lace.komorbid.includes(k.key)} disabled={!bisaUbah} onClick={() => toggle(k.key)}>
                {k.label}<span className="text-[10px] text-slate-400 tabular-nums">+{k.bobot}</span>
              </ChipPilih>
            ))}
          </div>
        </fieldset>
      </div>
    </Bagian>
  );
}
