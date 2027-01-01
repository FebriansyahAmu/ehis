import { BagianKartu } from "@/components/shared/BagianKartu";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { angkaVital, bacaVital, type Bacaan } from "@/lib/vital/bacaan";
import { hitungNews2 } from "@/lib/vital/news2";
import { BATAS_TAB, peringatanVital, type Peringatan } from "@/lib/vital/peringatan";
import type { RingkasVitalDTO } from "@/lib/schemas/observation";
import { LencanaNews2 } from "./LencanaNews2";
import { NADA_SEL } from "./nadaVital";

function Sel({ bacaan, peringatan, terakhirAt }: { bacaan: Bacaan; peringatan: Peringatan; terakhirAt: string }) {
  const { label, nilai, satuan, rinci, alasan, waktu } = bacaan;
  const { arah, tingkat } = peringatan;
  const nada = NADA_SEL[tingkat];
  const catatan = [alasan, rinci, waktu && waktu !== terakhirAt && waktuSingkat(waktu)].filter(Boolean).join(", ");
  return (
    <div className={cn("min-w-0 rounded-lg px-3 py-2", nada.kotak)}>
      <dt className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="truncate">{label}</span>
        {arah && <span className={cn("font-semibold", nada.ket)}>{arah}</span>}
      </dt>
      <dd className="mt-0.5">
        <span className={cn("font-semibold tabular-nums", nilai === null ? "text-xs" : "text-base", nada.nilai)}>
          {nilai ?? (alasan ? "Tidak dinilai" : "Belum diukur")}
          {nilai !== null && satuan && <span className={cn("ml-1 text-[11px] font-normal", nada.ket)}>{satuan}</span>}
        </span>
        {catatan && <span className={cn("block text-[11px] tabular-nums", nada.ket)}>{catatan}</span>}
      </dd>
    </div>
  );
}

function UkuranBadan({ terkini: { vitalSigns: v, waktu } }: { terkini: NonNullable<RingkasVitalDTO["terkini"]> }) {
  const imt = v.beratBadan && v.tinggiBadan ? v.beratBadan / (v.tinggiBadan / 100) ** 2 : null;
  const pada = (iso: string | undefined) => (iso ? ` (${waktuSingkat(iso)})` : "");
  const isi = [
    v.beratBadan && `Berat ${angkaVital(v.beratBadan)} kg${pada(waktu.beratBadan)}`,
    v.tinggiBadan && `Tinggi ${angkaVital(v.tinggiBadan)} cm${pada(waktu.tinggiBadan)}`,
    imt && `IMT ${angkaVital(imt)}`,
  ].filter(Boolean);
  if (isi.length === 0) return null;
  return <p className="mt-2 text-[11px] text-slate-600 tabular-nums">{isi.join(", ")}</p>;
}

export function KartuTerkini({ ringkas: { terkini, terakhir, acuan } }: { ringkas: RingkasVitalDTO }) {
  if (!terkini || !terakhir) {
    return (
      <BagianKartu judul="Tanda vital terkini">
        <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-600">Belum pernah diukur di kunjungan ini.</p>
      </BagianKartu>
    );
  }
  return (
    <BagianKartu
      judul="Tanda vital terkini"
      ket={`Diukur ${waktuSingkat(terakhir.waktuObservasi)} oleh ${terakhir.perawat}`}
      aksi={<LencanaNews2 hasil={hitungNews2(terakhir, acuan.umurTahun)} />}
    >
      <dl className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        {bacaVital(terkini).map((bacaan) => (
          <Sel
            key={bacaan.ukuran}
            bacaan={bacaan}
            peringatan={peringatanVital(bacaan.ukuran, terkini, BATAS_TAB, acuan.kelompok)}
            terakhirAt={terakhir.waktuObservasi}
          />
        ))}
      </dl>
      <UkuranBadan terkini={terkini} />
    </BagianKartu>
  );
}
