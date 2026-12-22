"use client";

// Tab "Citra" — penampil belum tersambung ke PACS. Yang tampil hanya gambar contoh per modalitas dan
// selalu diberi tanda di atas gambarnya, supaya tidak pernah dikira citra pasien. No. ACSN ditampilkan
// karena itulah kunci mencari citra asli di PACS/konsol alat. Komponen shadcn: Alert · Button.

import { useState } from "react";
import { Contrast, ImageOff, RotateCcw, TriangleAlert, ZoomIn, ZoomOut } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import AcsnChip from "@/components/shared/rad/AcsnChip";
import { SENTUH, Segmen } from "@/components/shared/landing/Segmen";
import { KodeModalitas } from "../../landing/DeretModalitas";
import { labelModalitas } from "../../landing/radLanding";
import { Kosong } from "../AkuisisiPane";
import type { DetailRad } from "../radDetail";
import { seriContoh } from "./gambarContoh";

const JENDELA = {
  asli: { label: "Asli", filter: "" },
  paru: { label: "Paru", filter: "brightness(1.35) contrast(0.9)" },
  lunak: { label: "Jaringan lunak", filter: "brightness(1.05) contrast(1.3)" },
  tulang: { label: "Tulang", filter: "brightness(0.8) contrast(1.8)" },
} as const;
type Jendela = keyof typeof JENDELA;

const ZOOM = { min: 1, maks: 3, langkah: 0.5 };

export function CitraPane({ detail: { item } }: { detail: DetailRad }) {
  const [alat, setAlat] = useState(item.modalitas[0] ?? "");
  const [seri, setSeri] = useState("");
  const [jendela, setJendela] = useState<Jendela>("asli");
  const [balik, setBalik] = useState(false);
  const [zoom, setZoom] = useState(1);

  const daftar = seriContoh(alat);
  const aktif = daftar.find((s) => s.id === seri) ?? daftar[0];
  const filter = [JENDELA[jendela].filter, balik && "invert(1)"].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-3">
      <Alert className="border-amber-200 bg-amber-50 py-2.5 text-amber-900 [&>svg]:text-amber-600">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle className="text-xs font-semibold">Penampil belum tersambung ke PACS</AlertTitle>
        <AlertDescription className="text-[11px] text-amber-800">
          <p>Gambar di bawah hanya contoh, bukan citra pasien. Baca citra asli di PACS atau konsol alat dengan No. ACSN:</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5">
            {item.items.map((i) => (
              <li key={i.id} className="flex items-center gap-1.5 text-amber-950">
                <KodeModalitas kode={i.modalitas} />{i.nama} <AcsnChip acsn={i.acsn} pemeriksaan={i.nama} />
              </li>
            ))}
          </ul>
        </AlertDescription>
      </Alert>

      {item.modalitas.length > 1 && (
        <Segmen label="Modalitas" className="self-start" value={alat} onChange={(m) => { setAlat(m); setSeri(""); setZoom(1); }} opsi={item.modalitas.map((m) => ({ value: m, label: labelModalitas(m) }))} />
      )}

      {!aktif ? <Kosong judul="Tidak ada gambar contoh" ikon={ImageOff}>Belum tersedia untuk {labelModalitas(alat)}.</Kosong> : (
        <section aria-label="Penampil gambar contoh" className="overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-slate-200">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-3 py-2">
            {daftar.length > 1 && <Segmen label="Seri" value={aktif.id} onChange={setSeri} opsi={daftar.map((s) => ({ value: s.id, label: s.label }))} />}
            <Segmen<Jendela> label="Jendela" value={jendela} onChange={setJendela} opsi={(Object.keys(JENDELA) as Jendela[]).map((k) => ({ value: k, label: JENDELA[k].label }))} />
            <div className="ml-auto flex items-center gap-1">
              <Button variant={balik ? "secondary" : "ghost"} size="icon-xs" className={SENTUH} aria-label="Balik warna" aria-pressed={balik} onClick={() => setBalik((v) => !v)}><Contrast /></Button>
              <Button variant="ghost" size="icon-xs" className={SENTUH} aria-label="Perkecil" disabled={zoom <= ZOOM.min} onClick={() => setZoom((z) => z - ZOOM.langkah)}><ZoomOut /></Button>
              <span aria-live="polite" className="w-9 text-center text-[11px] text-slate-600 tabular-nums">{zoom * 100}%</span>
              <Button variant="ghost" size="icon-xs" className={SENTUH} aria-label="Perbesar" disabled={zoom >= ZOOM.maks} onClick={() => setZoom((z) => z + ZOOM.langkah)}><ZoomIn /></Button>
              <Button variant="ghost" size="icon-xs" className={SENTUH} aria-label="Kembalikan tampilan" onClick={() => { setZoom(1); setJendela("asli"); setBalik(false); }}><RotateCcw /></Button>
            </div>
          </div>
          <figure className="relative h-[calc(100dvh-26rem)] min-h-96 bg-black">
            <div role="region" aria-label="Area gambar" tabIndex={0} className="relative h-full overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
              <div aria-hidden="true" className="mx-auto transition-[width,height] motion-reduce:transition-none" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%`, filter }}>{aktif.gambar}</div>
            </div>
            <figcaption className="pointer-events-none absolute inset-x-0 top-0 flex justify-between gap-2 p-2.5 text-[11px] text-slate-300">
              <span className="rounded bg-black/60 px-1.5 py-0.5">{aktif.ket}</span>
              <span className="rounded bg-amber-400 px-1.5 py-0.5 font-semibold text-black">Gambar contoh, bukan citra pasien</span>
            </figcaption>
          </figure>
        </section>
      )}
    </div>
  );
}
