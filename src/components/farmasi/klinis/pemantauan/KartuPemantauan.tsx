import { useState } from "react";
import { ClipboardPlus, SquareCheck } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { lanjutanJenis, tulisTarget } from "@/lib/farmasi/klinis/aturan";
import type { CatatanDTO, LanjutanDTO, NilaiPantau, ParameterPantau } from "@/lib/schemas/farmasi/klinis";
import { waktuSingkat } from "@/lib/time/localTime";
import { BarisData } from "../BarisData";
import { KartuKlinis, LencanaKlinis, type AlatKartu } from "../KartuKlinis";
import { DialogAkhiri } from "./DialogAkhiri";
import { DialogHasil } from "./DialogHasil";
import { LencanaPosisi } from "./LencanaPosisi";

const SEL = "px-2 py-1.5 align-top first:pl-0 last:pr-0";

function NilaiParameter({ hasil, parameter }: { hasil: NilaiPantau | undefined; parameter: ParameterPantau }) {
  if (!hasil) return <span className="text-slate-500">Belum ada</span>;
  const { nilai, asal, diperiksa } = hasil;
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <span className="font-medium text-slate-900 tabular-nums">{[nilai, parameter.satuan].filter(Boolean).join(" ")}</span>
      <LencanaPosisi nilai={nilai} parameter={parameter} />
      {asal && diperiksa && <span className="text-[11px] text-slate-600 tabular-nums">{asal}, <time dateTime={diperiksa}>{waktuSingkat(diperiksa)}</time></span>}
    </span>
  );
}

function tampilHasil(parameter: readonly ParameterPantau[], { data }: LanjutanDTO) {
  if (data.jenis === "Selesai") return <p>Pemantauan diakhiri: {data.catatan}</p>;
  if (data.jenis !== "Hasil") return null;
  return (
    <>
      <ul className="space-y-0.5">
        {data.nilai.map((hasil) => {
          const p = parameter.find((x) => x.id === hasil.parameter);
          return p && <li key={p.id} className="flex flex-wrap items-center gap-x-2"><span className="text-slate-600">{p.nama}</span><NilaiParameter hasil={hasil} parameter={p} /></li>;
        })}
      </ul>
      <p>Tujuan terapi {data.penilaian.toLowerCase()}.</p>
      {data.rekomendasi && <p className="break-words whitespace-pre-line">Rekomendasi: {data.rekomendasi}</p>}
    </>
  );
}

export function KartuPemantauan({ resepId, catatan, alat }: { resepId: string; catatan: CatatanDTO<"Pemantauan">; alat: AlatKartu }) {
  const [dialog, setDialog] = useState<"hasil" | "akhiri" | null>(null);
  const { isi: { tujuan, parameter }, obat } = catatan;
  const nama = obat.map((o) => o.nama).join(", ");
  const selesai = lanjutanJenis(catatan, "Selesai").length > 0;
  const hasil = lanjutanJenis(catatan, "Hasil");
  const terakhir = (id: string) => hasil.flatMap((h) => h.data.nilai).findLast((n) => n.parameter === id);
  const tutup = () => setDialog(null);

  return (
    <KartuKlinis
      catatan={catatan}
      judul={nama}
      lencana={<LencanaKlinis nada={selesai ? "selesai" : "perlu"}>{selesai ? "Selesai" : hasil.at(-1)?.data.penilaian ?? "Belum ada hasil"}</LencanaKlinis>}
      alat={alat}
      tampilLanjutan={(l) => tampilHasil(parameter, l)}
      peringatanHapus="Rencana pemantauannya dihapus."
      aksi={!selesai && (
        <>
          <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setDialog("akhiri")}>
            <SquareCheck aria-hidden="true" />
            Akhiri
          </Button>
          <Button type="button" size="xs" className={SENTUH} onClick={() => setDialog("hasil")}>
            <ClipboardPlus aria-hidden="true" />
            Catat hasil
          </Button>
        </>
      )}
    >
      <BarisData butir={[{ label: "Tujuan terapi", isi: tujuan }]} />
      <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={`Parameter pemantauan ${nama}`}>
        <table className="w-full min-w-104 text-left text-xs">
          <thead className="text-[11px] text-slate-600">
            <tr className="border-b border-slate-200">
              {["Parameter", "Target", "Diperiksa", "Nilai terakhir"].map((judul) => <th key={judul} scope="col" className={`${SEL} font-medium`}>{judul}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {parameter.map((p) => (
              <tr key={p.id}>
                <th scope="row" className={`${SEL} font-medium text-slate-900`}>{p.nama}</th>
                <td className={`${SEL} tabular-nums`}>{tulisTarget(p)}</td>
                <td className={SEL}>{p.frekuensi}</td>
                <td className={SEL}><NilaiParameter hasil={terakhir(p.id)} parameter={p} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dialog === "hasil" && <DialogHasil resepId={resepId} catatanId={catatan.id} obat={nama} parameter={parameter} onLanjut={alat.onLanjut} onTutup={tutup} />}
      {dialog === "akhiri" && <DialogAkhiri obat={nama} onLanjut={alat.onLanjut} onTutup={tutup} />}
    </KartuKlinis>
  );
}
