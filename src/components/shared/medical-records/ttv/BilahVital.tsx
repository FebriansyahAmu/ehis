import { Activity, Gauge, Heart, Layers, Thermometer, Wind, Zap, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { IGDVitalSigns } from "@/lib/data";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { bacaanVital, type BacaanVital, type KunciVital, type TingkatVital } from "./bacaanVital";
import { useVitalTerakhir } from "./useVitalTerakhir";

const IKON: Record<KunciVital, LucideIcon> = {
  td: Activity,
  nadi: Heart,
  rr: Wind,
  spo2: Gauge,
  suhu: Thermometer,
  gcs: Layers,
  nyeri: Zap,
};

const NADA: Record<TingkatVital, { kotak: string; nilai: string; ket: string }> = {
  normal: { kotak: "bg-emerald-50 ring-emerald-200", nilai: "text-emerald-800", ket: "text-emerald-700" },
  waspada: { kotak: "bg-amber-50 ring-amber-200", nilai: "text-amber-900", ket: "text-amber-800" },
  kritis: { kotak: "bg-rose-50 ring-rose-200", nilai: "text-rose-800", ket: "text-rose-700" },
  kosong: { kotak: "bg-white ring-slate-200", nilai: "text-slate-500", ket: "text-slate-500" },
};

const SEBUTAN: Record<TingkatVital, string> = { normal: "normal", waspada: "waspada", kritis: "kritis", kosong: "belum diukur" };

function Butir({ kunci, label, nama, nilai, satuan, tingkat }: BacaanVital) {
  const Ikon = IKON[kunci];
  const nada = NADA[tingkat];
  const kosong = tingkat === "kosong";
  return (
    <li title={`${nama}: ${kosong ? SEBUTAN.kosong : `${nilai} ${satuan}`}`} className={cn("relative flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 ring-1", nada.kotak)}>
      {tingkat === "kritis" && <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-rose-500 motion-safe:animate-pulse" />}
      <Ikon aria-hidden className={cn("size-3 shrink-0", nada.ket)} />
      <div className="leading-none">
        <p className={cn("text-[10px] font-semibold", nada.ket)}>{label}</p>
        <p className={cn("mt-0.5 text-xs font-bold tabular-nums", nada.nilai)}>
          {nilai}
          {!kosong && <span className={cn("ml-0.5 text-[10px] font-normal", nada.ket)}>{satuan}</span>}
          <span className="sr-only">, {SEBUTAN[tingkat]}</span>
        </p>
      </div>
    </li>
  );
}

const hariLain = (tanggal: string): string =>
  tanggal === localYmd(new Date()) ? "" : `${tanggal.slice(8, 10)}/${tanggal.slice(5, 7)} `;

export function BilahVital({ kunjunganId, contoh }: { kunjunganId: string; contoh: IGDVitalSigns | null }) {
  const { terakhir, dimuat, galat, memuat, muat } = useVitalTerakhir(kunjunganId);
  const vital = terakhir?.vitalSigns ?? contoh;

  return (
    <div className="border-t border-slate-200 bg-slate-50 px-3 py-2 md:px-4">
      <div className="relative flex items-center gap-1.5 overflow-x-auto p-0.5 [scrollbar-width:none]">
        <div className="mr-1 shrink-0 leading-tight">
          <p className="text-[10px] font-semibold text-slate-600">Tanda vital</p>
          <p role="status" className="text-[10px] whitespace-nowrap text-slate-500">
            {terakhir && `${hariLain(terakhir.tanggal)}${terakhir.jam} · ${terakhir.perawat}`}
            {!vital && !galat && (dimuat ? "Belum diukur" : "Memuat…")}
            {galat && !terakhir && "Gagal dimuat"}
          </p>
        </div>
        {galat && (
          <Button type="button" variant="outline" size="xs" disabled={memuat} onClick={() => void muat()}>
            {terakhir ? "Perbarui" : "Coba lagi"}
          </Button>
        )}
        <ul className="flex items-center gap-1.5">
          {bacaanVital(vital).map((butir) => (
            <Butir key={butir.kunci} {...butir} />
          ))}
        </ul>
      </div>
    </div>
  );
}
