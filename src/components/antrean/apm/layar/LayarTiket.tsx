import { useEffect, useRef, useState } from "react";
import { CircleCheck, ClipboardList, Pill, Printer, Stethoscope, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { arahanTiket, labelNomor, perkiraanLayan, type Arahan } from "@/lib/antrean/apm/tiket";
import type { TiketDTO } from "@/lib/schemas/antrean/anjungan";
import { cn } from "@/lib/ui/utils";
import { fmtJam } from "../../board/boardShared";
import { useWaktu } from "../../display/displayShared";
import type { Tiket } from "../apmState";
import { TOMBOL } from "../Layar";
import { RincianTiket } from "../RincianTiket";
import { TiketCetak } from "../TiketCetak";

const JUDUL: Record<Tiket["asal"], string> = {
  ambil: "Nomor antrean Anda sudah terbit",
  checkin: "Check-in berhasil",
  ulang: "Anda sudah punya nomor antrean",
};
const IKON: Record<Arahan["tujuan"], LucideIcon> = {
  loket: ClipboardList,
  poli: Stethoscope,
  farmasi: Pill,
  selesai: CircleCheck,
};
const DETIK_KEMBALI = 15;
const JEDA_CETAK = 350;
const NOMOR_PENDEK = 5;

export function LayarTiket({ tiket, onSelesai }: { tiket: Tiket; onSelesai: () => void }) {
  const { data, asal } = tiket;
  const { cetakOtomatis, lebar } = useAturanApm();
  const [putaran, setPutaran] = useState(0);
  const refJudul = useRef<HTMLHeadingElement>(null);
  const kini = useWaktu(60_000)?.getTime() ?? 0;
  const arahan = arahanTiket(data);
  const perkiraan = perkiraanLayan(data.estimasiAt, kini);
  const cetakSendiri = cetakOtomatis && asal !== "ulang";
  useCetakSekali(cetakSendiri);

  useEffect(() => refJudul.current?.focus({ preventScroll: true }), []);

  const cetak = () => {
    window.print();
    setPutaran((n) => n + 1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
        <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center gap-6 px-6 py-7">
          <h1
            ref={refJudul}
            tabIndex={-1}
            className="flex items-center gap-3 text-3xl leading-tight font-semibold tracking-tight text-balance outline-none"
          >
            <CircleCheck className="size-9 shrink-0 text-emerald-600" aria-hidden />
            {JUDUL[asal]}
          </h1>

          <Card className="gap-0 overflow-hidden rounded-3xl py-0 shadow-xs">
            <CardContent className="grid px-0 @2xl:grid-cols-[minmax(16rem,2fr)_3fr]">
              <div className="flex flex-col justify-center border-b border-dashed border-slate-300 bg-primary/5 p-8 @2xl:border-r @2xl:border-b-0">
                <NomorTiket tiket={data} perkiraan={perkiraan} />
              </div>
              <div className="flex flex-col justify-center p-8">
                <RincianTiket tiket={data} />
              </div>
            </CardContent>
          </Card>

          <KartuArahan arahan={arahan} />
        </div>
      </div>

      <footer className="flex shrink-0 items-center gap-3 border-t border-border bg-background px-6 py-4">
        <Button variant="outline" className={cn(TOMBOL, "px-8 has-[>svg]:px-8")} onClick={cetak}>
          <Printer aria-hidden />
          {cetakSendiri || asal === "ulang" || putaran > 0 ? "Cetak ulang struk" : "Cetak struk"}
        </Button>
        <Selesai key={putaran} onSelesai={onSelesai} />
      </footer>
      <TiketCetak tiket={data} tujuan={arahan.judul} perkiraan={perkiraan} lebar={lebar} />
    </div>
  );
}

function useCetakSekali(aktif: boolean) {
  const sudah = useRef(false);
  useEffect(() => {
    if (!aktif || sudah.current) return;
    const id = setTimeout(() => {
      sudah.current = true;
      window.print();
    }, JEDA_CETAK);
    return () => clearTimeout(id);
  }, [aktif]);
}

function NomorTiket({ tiket, perkiraan }: { tiket: TiketDTO; perkiraan: number | null }) {
  const { nomor, diDepan } = tiket;
  return (
    <>
      <p className="text-lg text-muted-foreground">{labelNomor(tiket)}</p>
      <p
        className={cn(
          "leading-none font-semibold tracking-tight whitespace-nowrap text-primary tabular-nums",
          nomor.length > NOMOR_PENDEK ? "text-7xl" : "text-8xl",
        )}
      >
        {nomor}
      </p>
      {perkiraan !== null && (
        <p className="mt-4 text-lg">
          Perkiraan dilayani <strong className="font-semibold tabular-nums">{fmtJam(perkiraan)}</strong>
        </p>
      )}
      {diDepan === 0 && <p className="mt-4 text-lg">Anda di urutan paling depan</p>}
      {diDepan !== null && diDepan > 0 && (
        <p className="mt-4 text-lg tabular-nums">
          <strong className="font-semibold">{diDepan} orang</strong> menunggu di depan Anda
        </p>
      )}
    </>
  );
}

function KartuArahan({ arahan: { tujuan, judul, isi } }: { arahan: Arahan }) {
  const Ikon = IKON[tujuan];
  const keLoket = tujuan === "loket";
  return (
    <section
      aria-label="Langkah berikutnya"
      className={cn(
        "flex items-center gap-5 rounded-3xl border p-6",
        keLoket ? "border-amber-300 bg-amber-50 text-amber-950" : "border-emerald-300 bg-emerald-50 text-emerald-950",
      )}
    >
      <span
        className={cn(
          "flex size-14 shrink-0 items-center justify-center rounded-2xl text-white",
          keLoket ? "bg-amber-700" : "bg-emerald-700",
        )}
      >
        <Ikon className="size-7" aria-hidden />
      </span>
      <div>
        <h2 className="text-2xl leading-tight font-semibold">{judul}</h2>
        <p className="mt-1 text-lg leading-snug">{isi}</p>
      </div>
    </section>
  );
}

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
      <p className="text-base text-muted-foreground tabular-nums @max-2xl:sr-only">
        Kembali ke awal dalam {Math.max(0, sisa)} detik
      </p>
      <Button className={cn(TOMBOL, "min-w-40 px-8 font-semibold")} onClick={onSelesai}>
        Selesai
      </Button>
    </div>
  );
}
