import { X } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { kunciAsal } from "@/lib/cairan/asal";
import type { UsulanVolume } from "@/lib/cairan/terapiMasuk";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { waktuSingkat } from "@/lib/time/localTime";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { angkaVital } from "@/lib/vital/bacaan";
import { InputVolume } from "./InputVolume";
import type { BarisIsian, SumberBaris } from "./isianCairan";
import { mL } from "./katalogCairan";
import type { CairanBerjalan as Berjalan, TerapiDiusulkan } from "./useCairanBerjalan";

const MENIT_WAJAR = 10;

interface Pilihan {
  sumber: SumberBaris;
  ket: string;
  periksa: string | null;
  volume: number | null;
  selisihWajar: number;
}

function ketTerapi({ sejak, volume, laju }: UsulanVolume, hingga: string | null): string {
  const jam = waktuSingkat(new Date(sejak).toISOString());
  if (volume === null && hingga !== null && sejak <= Date.parse(hingga)) return `Sudah dicatat sampai ${jam}`;
  return [laju > 0 && `${angkaVital(laju)} mL/jam`, volume !== null && `sekitar ${mL(volume)}`, `sejak ${jam}`].filter(Boolean).join(", ");
}

const ketManual = ({ sejak, volume }: UsulanVolume, manualPada: string | null): string | null =>
  volume !== null && manualPada !== null && Date.parse(manualPada) > sejak
    ? `Ada volume yang diketik tanpa nama infus, ${waktuSingkat(manualPada)}. Kurangi bila itu dari infus ini.`
    : null;

const pilihanTerapi = ({ id, nama, jenis, hingga, manualPada, usulan }: TerapiDiusulkan): Pilihan => ({
  sumber: { asal: { jenis: "Terapi", id, hingga }, kategori: jenis === "Transfusi" ? "Transfusi" : "IV", nama },
  ket: ketTerapi(usulan, hingga),
  periksa: ketManual(usulan, manualPada),
  volume: usulan.volume,
  selisihWajar: (usulan.laju * MENIT_WAJAR) / 60,
});

const susunPilihan = ({ terapi, obat }: Berjalan): Pilihan[] => [
  ...terapi.map(pilihanTerapi),
  ...obat.map(({ id, nama, pada }): Pilihan => ({
    sumber: { asal: { jenis: "MAR", id }, kategori: "IV", nama }, ket: `Diberikan ${waktuSingkat(pada)}, volumenya belum diisi`, periksa: null, volume: null, selisihWajar: 0,
  })),
];

const berbeda = ({ volume, selisihWajar }: Pilihan, isi: string): boolean => volume !== null && Math.abs(Number(isi) - volume) > selisihWajar;

interface Props {
  id: string;
  berjalan: Berjalan;
  baris: readonly BarisIsian[];
  galat: GalatIsian;
  onIsi: (isi: readonly { sumber: SumberBaris; volume: string }[]) => void;
  onBuang: (barisId: string) => void;
}

export function CairanBerjalan({ id, berjalan, baris, galat, onIsi, onBuang }: Props) {
  const pilihan = susunPilihan(berjalan).map((satu) => {
    const kunci = kunciAsal(satu.sumber.asal);
    return { ...satu, kunci, isi: baris.find((b) => b.id === kunci)?.volume ?? "" };
  });
  const tersisa = baris.filter((b) => b.asal && !pilihan.some(({ kunci }) => kunci === b.id));
  const usulan = pilihan.flatMap((satu) => (satu.isi === "" && satu.volume !== null && !satu.periksa ? [{ sumber: satu.sumber, volume: String(satu.volume) }] : []));
  if (pilihan.length === 0 && tersisa.length === 0) return null;

  return (
    <section aria-labelledby={`${id}-berjalan`} className="mb-3 rounded-lg bg-sky-50/70 p-2.5 ring-1 ring-sky-200/70 ring-inset">
      <div className="mb-1.5 flex min-h-6 flex-wrap items-center justify-between gap-2">
        <h3 id={`${id}-berjalan`} className="text-xs font-semibold text-sky-950">Infus dan obat yang berjalan</h3>
        {usulan.length > 1 && <Button type="button" variant="outline" size="xs" className={`${SENTUH} bg-white`} onClick={() => onIsi(usulan)}>Pakai semua</Button>}
      </div>
      <ul className="space-y-2">
        {pilihan.map((satu) => {
          const { kunci, sumber, ket, periksa, volume, isi } = satu;
          const medan = kunciMedan(id, kunci);
          const salah = galat[kunci];
          return (
            <li key={kunci} data-medan={medan} className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-x-2 gap-y-1">
              <div className="min-w-0">
                <Label htmlFor={medan} className="block text-xs leading-snug font-medium break-words text-slate-900">{sumber.nama}<span className="sr-only">, volume dalam mL</span></Label>
                <p id={`${medan}-ket`} className="text-[11px]/snug text-slate-600 tabular-nums">{ket}{periksa && <span className="block text-amber-800">{periksa}</span>}</p>
              </div>
              <InputVolume kunci={medan} volume={isi} galat={salah} ket={`${medan}-ket`} onUbah={(baru) => onIsi([{ sumber, volume: baru }])} />
              {volume !== null && berbeda(satu, isi) && (
                <Button type="button" variant="outline" size="xs" className={`${SENTUH} col-start-2 bg-white tabular-nums`} onClick={() => onIsi([{ sumber, volume: String(volume) }])}>Pakai {volume.toLocaleString("id-ID")}</Button>
              )}
              {salah && <p id={`${medan}-galat`} className="col-span-full text-right text-[11px] text-rose-700">{salah}</p>}
            </li>
          );
        })}
        {tersisa.map(({ id: barisId, jenis, volume }) => (
          <li key={barisId} className="flex items-center justify-between gap-2 text-[11px]/snug text-amber-900 tabular-nums">
            <span className="min-w-0 break-words">{jenis}, {mL(Number(volume))}. Tidak ada di daftar yang berjalan pada jam ini.</span>
            <Button type="button" variant="ghost" size="icon-xs" aria-label={`Buang ${jenis}`} className={`${SENTUH} text-slate-500 hover:text-rose-700`} onClick={() => onBuang(barisId)}><X aria-hidden="true" /></Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
