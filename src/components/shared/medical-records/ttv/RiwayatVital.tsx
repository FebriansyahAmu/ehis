import { Fragment, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { AcuanVital, ObservationDTO } from "@/lib/schemas/observation";
import { tanggalKalender, waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { angkaVital, bacaVital, sebutAlasan, UKURAN_TAMPIL, type Bacaan, type UkuranTampil } from "@/lib/vital/bacaan";
import { hitungNews2 } from "@/lib/vital/news2";
import { BATAS_TAB, peringatanVital, type Tingkat } from "@/lib/vital/peringatan";
import { NADA_NEWS2 } from "./nadaVital";

const JUDUL: Record<UkuranTampil, string> = {
  td: "TD", nadi: "Nadi", respirasi: "RR", suhu: "Suhu", spo2: "SpO₂", gcs: "GCS", skalaNyeri: "Nyeri", kesadaran: "Kesadaran",
};
const JUMLAH_KOLOM = UKURAN_TAMPIL.length + 4;

const NADA_TEKS: Record<Tingkat, string> = {
  normal: "text-slate-900", netral: "text-slate-900", kosong: "text-slate-500", waspada: "font-semibold text-amber-800", kritis: "font-semibold text-rose-700",
};

export interface AksiBaris {
  onKoreksi: (baris: ObservationDTO) => void;
  onBatalkan: (baris: ObservationDTO) => void;
}

interface PropsBaris {
  baris: ObservationDTO;
  acuan: AcuanVital;
  aksi: AksiBaris | null;
}

function Nilai({ bacaan, baris, acuan }: { bacaan: Bacaan; baris: ObservationDTO; acuan: AcuanVital }) {
  const { ukuran, nilai, alasan } = bacaan;
  if (nilai === null && alasan) return <span className="text-slate-600">TN<span className="sr-only">, tidak dinilai: {alasan}</span></span>;
  if (nilai === null) return <span className="text-slate-500">—<span className="sr-only">tidak diukur</span></span>;
  if (baris.ditarik) return <span className="text-slate-500 line-through">{nilai}</span>;
  const { tingkat, arah } = peringatanVital(ukuran, baris, BATAS_TAB, acuan.kelompok);
  return <span className={NADA_TEKS[tingkat]}>{nilai}{arah && <span className="sr-only">, {arah.toLowerCase()}</span>}</span>;
}

function SkorNews2({ baris, acuan }: { baris: ObservationDTO; acuan: AcuanVital }) {
  const hasil = hitungNews2(baris, acuan.umurTahun);
  if (baris.ditarik || hasil.keadaan !== "ada") return <span className="text-slate-500">—</span>;
  const { lencana, label } = NADA_NEWS2[hasil.tingkat];
  return <Badge className={cn("border-0 tabular-nums", lencana)}>{hasil.skor}<span className="sr-only">, {label}</span></Badge>;
}

function MenuBaris({ baris, aksi }: Pick<PropsBaris, "baris" | "aksi">) {
  if (!aksi || baris.ditarik) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={`Aksi untuk catatan ${waktuSingkat(baris.waktuObservasi)}`} className={cn(SENTUH, "text-slate-600")}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="text-xs" onSelect={() => aksi.onKoreksi(baris)}>Koreksi nilai</DropdownMenuItem>
        <DropdownMenuItem className="text-xs" onSelect={() => aksi.onBatalkan(baris)}>Batalkan catatan</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function catatanBaris(baris: ObservationDTO): string[] {
  const { ditarik, vitalSigns: { beratBadan, tinggiBadan } } = baris;
  if (ditarik) return [`${ditarik.diganti ? "Dikoreksi" : "Dibatalkan"} oleh ${ditarik.oleh}, ${waktuSingkat(ditarik.pada)}. Alasan: ${ditarik.alasan}`];
  const badan = [beratBadan && `Berat ${angkaVital(beratBadan)} kg`, tinggiBadan && `Tinggi ${angkaVital(tinggiBadan)} cm`].filter(Boolean).join(", ");
  return [badan, sebutAlasan(baris)].filter((teks): teks is string => !!teks);
}

function CatatanBaris({ isi }: { isi: readonly string[] }) {
  return isi.map((teks) => <p key={teks} className="text-[11px] text-slate-600 tabular-nums">{teks}</p>);
}

function JamBaris({ baris }: { baris: ObservationDTO }) {
  return (
    <>
      <time dateTime={baris.waktuObservasi} className={cn("font-semibold", baris.ditarik ? "text-slate-500 line-through" : "text-slate-900")}>{baris.jam}</time>
      {baris.mengoreksiId && !baris.ditarik && <span className="ml-1.5 text-[11px] font-normal text-slate-600">koreksi</span>}
    </>
  );
}

function BarisTabel({ baris, acuan, aksi }: PropsBaris) {
  const catatan = catatanBaris(baris);
  return (
    <>
      <tr className={cn("border-t border-slate-100", !baris.ditarik && "hover:bg-slate-50/70")}>
        <th scope="row" className="sticky left-0 z-1 bg-white px-2.5 py-1.5 text-left font-normal whitespace-nowrap">
          <JamBaris baris={baris} />
        </th>
        {bacaVital(baris).map((bacaan) => (
          <td key={bacaan.ukuran} className="px-2.5 py-1.5 whitespace-nowrap"><Nilai bacaan={bacaan} baris={baris} acuan={acuan} /></td>
        ))}
        <td className="px-2.5 py-1.5"><SkorNews2 baris={baris} acuan={acuan} /></td>
        <td className="max-w-40 truncate px-2.5 py-1.5 text-slate-600" title={baris.perawat}>{baris.perawat}</td>
        <td className="px-1.5 py-1.5 text-right"><MenuBaris baris={baris} aksi={aksi} /></td>
      </tr>
      {catatan.length > 0 && <tr><td colSpan={JUMLAH_KOLOM} className="px-2.5 pb-2"><CatatanBaris isi={catatan} /></td></tr>}
    </>
  );
}

function KartuBaris({ baris, acuan, aksi }: PropsBaris) {
  return (
    <li className="space-y-1 py-2.5">
      <div className="flex min-h-6 items-center gap-2 text-xs tabular-nums">
        <span><JamBaris baris={baris} /></span>
        <span className="min-w-0 flex-1 truncate text-slate-600">{baris.perawat}</span>
        <SkorNews2 baris={baris} acuan={acuan} />
        <MenuBaris baris={baris} aksi={aksi} />
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs tabular-nums @sm:grid-cols-4">
        {bacaVital(baris).map((bacaan) => (
          <div key={bacaan.ukuran} className="min-w-0">
            <dt className="text-[11px] text-slate-500">{JUDUL[bacaan.ukuran]}</dt>
            <dd className="truncate"><Nilai bacaan={bacaan} baris={baris} acuan={acuan} /></dd>
          </div>
        ))}
      </dl>
      <CatatanBaris isi={catatanBaris(baris)} />
    </li>
  );
}

const perTanggal = (riwayat: readonly ObservationDTO[]): [string, ObservationDTO[]][] => {
  const kelompok = new Map<string, ObservationDTO[]>();
  for (const baris of riwayat) kelompok.set(baris.tanggal, [...(kelompok.get(baris.tanggal) ?? []), baris]);
  return [...kelompok];
};

export function RiwayatVital({ riwayat, acuan, aksi, kaki }: {
  riwayat: readonly ObservationDTO[];
  acuan: AcuanVital;
  aksi: AksiBaris | null;
  kaki?: ReactNode;
}) {
  const hari = perTanggal(riwayat);
  return (
    <BagianKartu judul="Riwayat pengukuran" ket="Terbaru di atas. TN berarti tidak dinilai.">
      {hari.length === 0 && <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-600">Belum ada pengukuran.</p>}
      {hari.length > 0 && (
        <>
          <div role="region" aria-label="Riwayat pengukuran tanda vital" tabIndex={0} className="relative hidden overflow-x-auto rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring @3xl:block">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="text-[11px] text-slate-600">
                <tr>
                  {["Jam", ...UKURAN_TAMPIL.map((u) => JUDUL[u]), "NEWS2", "Petugas"].map((judul) => (
                    <th key={judul} scope="col" className="px-2.5 py-1.5 font-medium whitespace-nowrap first:sticky first:left-0 first:z-1 first:bg-white">{judul}</th>
                  ))}
                  <th scope="col" className="w-9"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              {hari.map(([tanggal, baris]) => (
                <tbody key={tanggal}>
                  <tr>
                    <th scope="colgroup" colSpan={JUMLAH_KOLOM} className="bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">{tanggalKalender(tanggal)}</th>
                  </tr>
                  {baris.map((b) => <BarisTabel key={b.id} baris={b} acuan={acuan} aksi={aksi} />)}
                </tbody>
              ))}
            </table>
          </div>
          <div className="@3xl:hidden">
            {hari.map(([tanggal, baris]) => (
              <Fragment key={tanggal}>
                <h4 className="mt-1 rounded-md bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 tabular-nums">{tanggalKalender(tanggal)}</h4>
                <ul className="divide-y divide-slate-100">
                  {baris.map((b) => <KartuBaris key={b.id} baris={b} acuan={acuan} aksi={aksi} />)}
                </ul>
              </Fragment>
            ))}
          </div>
        </>
      )}
      {kaki}
    </BagianKartu>
  );
}
