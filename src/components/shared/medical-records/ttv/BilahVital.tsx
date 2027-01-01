import { Activity, Gauge, Heart, Layers, Thermometer, Wind, Zap, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { IGDVitalSigns } from "@/lib/data";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { bacaUkuran, waktuLain, type Bacaan } from "@/lib/vital/bacaan";
import { BATAS_KEPALA, peringatanVital, type Tingkat } from "@/lib/vital/peringatan";
import { tanpaUkuran } from "@/lib/vital/terkini";
import { useRingkasVital } from "./useRingkasVital";

const DITAMPILKAN = ["td", "nadi", "respirasi", "spo2", "suhu", "gcs", "skalaNyeri"] as const;

const IKON: Record<(typeof DITAMPILKAN)[number], LucideIcon> = {
  td: Activity,
  nadi: Heart,
  respirasi: Wind,
  spo2: Gauge,
  suhu: Thermometer,
  gcs: Layers,
  skalaNyeri: Zap,
};

const KOSONG = tanpaUkuran();

const NADA: Record<Tingkat, { kotak: string; nilai: string; ket: string }> = {
  normal: { kotak: "bg-emerald-50 ring-emerald-200", nilai: "text-emerald-800", ket: "text-emerald-700" },
  waspada: { kotak: "bg-amber-50 ring-amber-200", nilai: "text-amber-900", ket: "text-amber-800" },
  kritis: { kotak: "bg-rose-50 ring-rose-200", nilai: "text-rose-800", ket: "text-rose-700" },
  netral: { kotak: "bg-white ring-slate-200", nilai: "text-slate-900", ket: "text-slate-600" },
  kosong: { kotak: "bg-white ring-slate-200", nilai: "text-slate-500", ket: "text-slate-500" },
};

const SEBUTAN: Record<Tingkat, string> = {
  normal: "normal", waspada: "waspada", kritis: "kritis", netral: "tanpa batas normal", kosong: "belum diukur",
};

interface PropsButir {
  bacaan: Bacaan;
  ikon: LucideIcon;
  tingkat: Tingkat;
  terakhirAt: string | undefined;
}

function Butir({ bacaan: { label: nama, singkat: label, nilai, satuan, alasan, waktu }, ikon: Ikon, tingkat, terakhirAt }: PropsButir) {
  const lama = waktuLain(waktu, terakhirAt);
  const nada = NADA[tingkat];
  const kosong = nilai === null;
  const keadaan = kosong && alasan ? `tidak dinilai, ${alasan.toLowerCase()}` : SEBUTAN[tingkat];
  return (
    <li title={`${nama}: ${kosong ? keadaan : `${nilai} ${satuan}`}`} className={cn("relative flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 ring-1", nada.kotak)}>
      {tingkat === "kritis" && <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-rose-500 motion-safe:animate-pulse" />}
      <Ikon aria-hidden className={cn("size-3 shrink-0", nada.ket)} />
      <div className="leading-none">
        <p className={cn("text-[10px] font-semibold tabular-nums", nada.ket)}>
          {label}{lama && <span className="font-normal"> {lama}</span>}
        </p>
        <p className={cn("mt-0.5 text-xs font-bold tabular-nums", nada.nilai)}>
          {nilai ?? (alasan ? "TN" : "—")}
          {!kosong && <span className={cn("ml-0.5 text-[10px] font-normal", nada.ket)}>{satuan}</span>}
          <span className="sr-only">, {keadaan}</span>
        </p>
      </div>
    </li>
  );
}

const hariLain = (tanggal: string): string =>
  tanggal === localYmd(new Date()) ? "" : `${tanggal.slice(8, 10)}/${tanggal.slice(5, 7)} `;

export function BilahVital({ kunjunganId, contoh }: { kunjunganId: string; contoh: IGDVitalSigns | null }) {
  const { ringkas, dimuat, galat, memuat, muat } = useRingkasVital(kunjunganId);
  const terakhir = ringkas?.terakhir ?? null;
  const vital = ringkas?.terkini ?? (contoh && { ...KOSONG, vitalSigns: contoh });
  const kelompok = ringkas?.acuan.kelompok ?? null;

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
          {DITAMPILKAN.map((ukuran) => (
            <Butir
              key={ukuran}
              ikon={IKON[ukuran]}
              terakhirAt={terakhir?.waktuObservasi}
              bacaan={bacaUkuran(ukuran, vital ?? KOSONG)}
              tingkat={peringatanVital(ukuran, vital ?? KOSONG, BATAS_KEPALA, kelompok).tingkat}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
