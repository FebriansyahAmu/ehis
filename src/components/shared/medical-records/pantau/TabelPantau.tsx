import { useEffect, useRef } from "react";
import { useSaat } from "@/hooks/useSaat";
import { kelompokPantau, type ParameterPantau } from "@/lib/intensif/pantau/baca";
import { kolomLembar, type JamLembar, type KolomLembar } from "@/lib/intensif/pantau/lembar";
import type { BarisPantauDTO } from "@/lib/schemas/intensif/pantau";
import type { AcuanVital } from "@/lib/schemas/observation";
import { jamLokal } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import type { Tingkat } from "@/lib/vital/peringatan";
import { NADA_TEKS } from "../ttv/nadaVital";
import type { AksiBaris } from "../ttv/useTargetKoreksi";
import { IsiSel } from "./IsiSel";
import { RincianKolom } from "./RincianKolom";

export interface IsiLembar {
  kunjunganId: string;
  jam: readonly JamLembar<BarisPantauDTO>[];
  acuan: AcuanVital;
  masukAt: string | null;
  aksi: AksiBaris | null;
}

type Kolom = KolomLembar<BarisPantauDTO>;

const JAM_MS = 3_600_000;
const RUANG_KANAN_PX = 120;
const LATAR_SEL: Partial<Record<Tingkat, string>> = { waspada: "bg-amber-50", kritis: "bg-rose-50" };
const LEKAT_KIRI = "sticky left-0 z-1 border-r border-slate-200 bg-white text-left";
const garisJam = ({ awalJam }: Kolom): string => (awalJam ? "border-l border-slate-200" : "border-l border-dashed border-slate-100");

function useGulirTerbaru(kunci: string) {
  const wadah = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const kotak = wadah.current;
    const terbaru = kotak?.querySelector<HTMLElement>("[data-terbaru]");
    if (kotak && terbaru) kotak.scrollLeft = terbaru.offsetLeft + terbaru.offsetWidth + RUANG_KANAN_PX - kotak.clientWidth;
  }, [kunci]);
  return wadah;
}

function BarisJam({ jam }: { jam: IsiLembar["jam"] }) {
  const kini = useSaat();
  return (
    <tr>
      <th scope="col" rowSpan={2} className={cn(LEKAT_KIRI, "z-2 min-w-36 border-b px-2.5 align-bottom text-[11px] font-medium text-slate-600")}>Parameter</th>
      {jam.map(({ mulaiAt, baris }) => {
        const mulai = Date.parse(mulaiAt);
        const sekarang = kini >= mulai && kini < mulai + JAM_MS;
        return (
          <th
            key={mulaiAt}
            scope="colgroup"
            colSpan={baris.length || 1}
            aria-current={sekarang ? "time" : undefined}
            className={cn("h-6 min-w-14 border-l border-slate-200 px-1 text-[11px] font-medium", sekarang ? "bg-emerald-50 text-emerald-900" : mulai > kini ? "text-slate-500" : "text-slate-700")}
          >
            {jamLokal(mulaiAt)}
          </th>
        );
      })}
    </tr>
  );
}

function BarisParameter({ parameter: { label, satuan, baca }, kolom, acuan }: { parameter: ParameterPantau; kolom: readonly Kolom[]; acuan: AcuanVital }) {
  return (
    <tr className="group">
      <th scope="row" className={cn(LEKAT_KIRI, "h-7 border-b border-b-slate-100 px-2.5 font-medium whitespace-nowrap text-slate-800 group-hover:bg-slate-50")}>
        {label}{satuan && <span className="ml-1 text-[11px] font-normal text-slate-600">{satuan}</span>}
      </th>
      {kolom.map((satu) => {
        const { kunci, baris, sebelumMasuk } = satu;
        const sel = baris && baca(baris, acuan);
        const ditarik = !!baris?.ditarik;
        const tingkat = sel && !ditarik ? sel.tingkat : "kosong";
        return (
          <td
            key={kunci}
            title={sel?.arti ?? sel?.tidakDinilai ?? undefined}
            className={cn("border-b border-b-slate-100 px-1 text-center whitespace-nowrap group-hover:bg-slate-50", garisJam(satu), sebelumMasuk && "bg-slate-100/70", NADA_TEKS[tingkat], LATAR_SEL[tingkat])}
          >
            {sel && <IsiSel sel={sel} ditarik={ditarik} />}
          </td>
        );
      })}
    </tr>
  );
}

export function TabelPantau({ kunjunganId, jam, acuan, masukAt, aksi, kunciGulir }: IsiLembar & { kunciGulir: string }) {
  const wadah = useGulirTerbaru(kunciGulir);
  const kolom = kolomLembar(jam, masukAt);
  const terbaru = kolom.findLast(({ baris }) => baris)?.kunci;
  return (
    <div
      ref={wadah}
      role="region"
      aria-label="Lembar pantau per jam"
      tabIndex={0}
      className="relative max-h-[max(24rem,calc(100dvh-13rem))] overflow-auto overscroll-x-contain rounded-lg border border-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table className="w-full border-separate border-spacing-0 text-xs tabular-nums">
        <thead className="sticky top-0 z-2 bg-white">
          <BarisJam jam={jam} />
          <tr>
            {kolom.map((satu) => (
              <th key={satu.kunci} scope="col" data-terbaru={satu.kunci === terbaru || undefined} className={cn("h-7 border-b border-b-slate-200 bg-white px-0.5", garisJam(satu))}>
                {satu.baris && <RincianKolom baris={satu.baris} acuan={acuan} aksi={aksi} lain={satu.baris.kunjunganId !== kunjunganId} />}
              </th>
            ))}
          </tr>
        </thead>
        {kelompokPantau(acuan).map(({ judul, parameter }) => (
          <tbody key={judul}>
            <tr>
              <th scope="rowgroup" colSpan={kolom.length + 1} className="h-6 border-b border-slate-100 bg-slate-50 text-left text-[11px] font-semibold text-slate-700">
                <span className="sticky left-0 inline-block px-2.5">{judul}</span>
              </th>
            </tr>
            {parameter.map((p) => <BarisParameter key={p.kunci} parameter={p} kolom={kolom} acuan={acuan} />)}
          </tbody>
        ))}
      </table>
    </div>
  );
}
