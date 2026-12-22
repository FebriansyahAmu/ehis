"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, ClipboardList, Pill, Printer, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { arahanTiket, perkiraanLayan } from "@/lib/antrean/apm/tiket";
import { cariLoket } from "@/lib/antrean/loketAntrean";
import { usePosStore } from "@/lib/antrean/posStore";
import { cn } from "@/lib/ui/utils";
import { fmtJam } from "../../board/boardShared";
import { useWaktu } from "../../display/displayShared";
import { TOMBOL } from "../Layar";
import { labelNomor, nomorLoket, RincianAntrean } from "../RincianAntrean";
import { TiketCetak } from "../TiketCetak";
import type { Tiket } from "../apmState";

const JUDUL: Record<Tiket["asal"], string> = {
  ambil: "Nomor antrean Anda sudah terbit",
  checkin: "Check-in berhasil",
  ulang: "Anda sudah punya nomor antrean",
};
const IKON = { admisi: ClipboardList, poli: Stethoscope, farmasi: Pill };
/** Struk sudah tercetak sendiri, jadi cukup untuk membaca arahan sebelum layar dipakai pasien berikutnya. */
const DETIK_KEMBALI = 15;
/** Layar nomor selesai muncul dulu (animasi 300 ms): mencetak menahan halaman sampai selesai. */
const JEDA_CETAK = 350;

export function LayarTiket({ tiket, onSelesai }: { tiket: Tiket; onSelesai: () => void }) {
  const { rec, asal, diDepan } = tiket;
  const { cetakOtomatis, lebar } = useAturanApm();
  const [putaran, setPutaran] = useState(0);
  const refJudul = useRef<HTMLHeadingElement>(null);
  const sudahCetak = useRef(false);
  const kini = useWaktu(60_000)?.getTime() ?? 0;
  const tempat = cariLoket(usePosStore(), rec.loket);
  const arahan = arahanTiket(rec, tempat?.loket.nama);
  const perkiraan = perkiraanLayan(rec, kini);
  const Ikon = IKON[arahan.tujuan];
  const hadir = rec.tasks[0]?.waktu;
  const pernahCetak = cetakOtomatis || asal === "ulang" || putaran > 0;

  useEffect(() => {
    refJudul.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!cetakOtomatis || asal === "ulang" || sudahCetak.current) return;
    const id = setTimeout(() => {
      sudahCetak.current = true;
      window.print();
    }, JEDA_CETAK);
    return () => clearTimeout(id);
  }, [cetakOtomatis, asal]);

  const cetak = () => {
    window.print();
    setPutaran((n) => n + 1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
        <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center gap-6 px-6 py-7">
          <h1 ref={refJudul} tabIndex={-1} className="flex items-center gap-3 text-3xl leading-tight font-semibold tracking-tight text-balance outline-none">
            <CircleCheck className="size-9 shrink-0 text-emerald-600" aria-hidden />
            <span>
              {asal === "ambil" && nomorLoket(rec) ? "Nomor loket admisi Anda sudah terbit" : JUDUL[asal]}
              {asal === "ulang" && hadir && <span className="block text-lg font-normal tracking-normal text-muted-foreground tabular-nums">Tercatat hadir pukul {fmtJam(hadir)}</span>}
            </span>
          </h1>

          <Card className="gap-0 overflow-hidden rounded-3xl py-0 shadow-xs">
            <CardContent className="grid px-0 @2xl:grid-cols-[minmax(16rem,2fr)_3fr]">
              <div className="flex flex-col justify-center border-b border-dashed border-slate-300 bg-primary/5 p-8 @2xl:border-r @2xl:border-b-0">
                <p className="text-lg text-muted-foreground">{labelNomor(rec, tempat)}</p>
                <p className={cn("leading-none font-semibold tracking-tight whitespace-nowrap text-primary tabular-nums", rec.nomorAntrean.length > 5 ? "text-7xl" : "text-8xl")}>{rec.nomorAntrean}</p>
                {perkiraan !== null && <p className="mt-4 text-lg">Perkiraan dilayani <strong className="font-semibold tabular-nums">{fmtJam(perkiraan)}</strong></p>}
                {diDepan !== undefined && <p className="mt-4 text-lg tabular-nums">{diDepan > 0 ? <><strong className="font-semibold">{diDepan} orang</strong> menunggu di depan Anda</> : "Anda di urutan paling depan"}</p>}
              </div>
              <div className="flex flex-col justify-center p-8"><RincianAntrean rec={rec} tempat={tempat} denganKode /></div>
            </CardContent>
          </Card>

          <section
            aria-label="Langkah berikutnya"
            className={cn("flex items-center gap-5 rounded-3xl border p-6", arahan.tujuan === "admisi" ? "border-amber-300 bg-amber-50 text-amber-950" : "border-emerald-300 bg-emerald-50 text-emerald-950")}
          >
            <span className={cn("flex size-14 shrink-0 items-center justify-center rounded-2xl text-white", arahan.tujuan === "admisi" ? "bg-amber-700" : "bg-emerald-700")}>
              <Ikon className="size-7" aria-hidden />
            </span>
            <div>
              <h2 className="text-2xl leading-tight font-semibold">{arahan.judul}</h2>
              <p className="mt-1 text-lg leading-snug">{arahan.isi}</p>
            </div>
          </section>
        </div>
      </div>

      <footer className="flex shrink-0 items-center gap-3 border-t border-border bg-background px-6 py-4">
        <Button variant="outline" className={cn(TOMBOL, "px-8 has-[>svg]:px-8")} onClick={cetak}><Printer aria-hidden />{pernahCetak ? "Cetak ulang struk" : "Cetak struk"}</Button>
        <Selesai key={putaran} onSelesai={onSelesai} />
      </footer>
      <TiketCetak rec={rec} tempat={tempat} tujuan={arahan.judul} perkiraan={perkiraan} lebar={lebar} />
    </div>
  );
}

/** Hitung mundur sendiri; dimulai ulang (lewat `key`) sesudah mencetak. */
function Selesai({ onSelesai }: { onSelesai: () => void }) {
  const [sisa, setSisa] = useState(DETIK_KEMBALI);
  useEffect(() => {
    const id = setInterval(() => setSisa((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (sisa <= 0) onSelesai();
  }, [sisa, onSelesai]);

  return (
    <div className="ml-auto flex items-center gap-4">
      <p className="text-base text-muted-foreground tabular-nums @max-2xl:sr-only">Kembali ke awal dalam {Math.max(0, sisa)} detik</p>
      <Button className={cn(TOMBOL, "min-w-40 px-8 font-semibold")} onClick={onSelesai}>Selesai</Button>
    </div>
  );
}
