import { useCallback } from "react";
import { FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getLabResultForKunjungan, type LabResultDTO } from "@/lib/api/lab/labResult";
import type { LabOrderDTO } from "@/lib/api/lab/labOrder";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { DialogHasil, PenandaTangan, type Lencana } from "../order/DialogHasil";

type Penanda = "N" | "H" | "L" | "C";

const PENANDA: Record<Penanda, { label: string; nilai: string; lencana: string; baris: string }> = {
  N: { label: "Normal", nilai: "text-slate-900", lencana: "bg-emerald-50 text-emerald-800", baris: "" },
  H: { label: "Tinggi ↑", nilai: "font-bold text-amber-800", lencana: "bg-amber-100 text-amber-900", baris: "bg-amber-50/40" },
  L: { label: "Rendah ↓", nilai: "font-bold text-sky-800", lencana: "bg-sky-100 text-sky-900", baris: "bg-sky-50/40" },
  C: { label: "Kritis", nilai: "font-bold text-rose-800", lencana: "bg-rose-100 text-rose-800", baris: "bg-rose-50" },
};

const terisi = (hasil: LabResultDTO) => hasil.values.filter((v) => v.nilai?.trim());

function lencana(hasil: LabResultDTO): Lencana[] {
  const kritis = terisi(hasil).filter((v) => v.flag === "C").length;
  const abnormal = terisi(hasil).filter((v) => v.flag === "H" || v.flag === "L").length;
  return [
    ...(kritis > 0 ? [{ teks: `${kritis} kritis`, gaya: PENANDA.C.lencana }] : []),
    ...(abnormal > 0 ? [{ teks: `${abnormal} di luar rujukan`, gaya: PENANDA.H.lencana }] : []),
  ];
}

function IsiHasil({ hasil }: { hasil: LabResultDTO }) {
  const baris = terisi(hasil);
  const kategori = [...new Set(baris.map((v) => v.kategori))];
  return (
    <div className="space-y-3">
      {baris.length === 0 && <p className="py-6 text-center text-xs text-slate-600">Tidak ada parameter yang terisi.</p>}
      {kategori.map((nama) => (
        <div key={nama} className="relative overflow-x-auto rounded-xl ring-1 ring-slate-200">
          <table className="w-full text-xs">
            <caption className="bg-slate-50 px-3 py-1.5 text-left text-[11px] font-semibold text-slate-700">{nama}</caption>
            <thead>
              <tr className="border-b border-slate-100 text-left text-[11px] text-slate-600">
                {["Parameter", "Hasil", "Satuan", "Rujukan", "Penanda"].map((judul) => <th key={judul} scope="col" className="px-3 py-1.5 font-medium">{judul}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {baris.filter((v) => v.kategori === nama).map((v) => {
                const penanda = v.flag ? PENANDA[v.flag] : null;
                return (
                  <tr key={v.id} className={penanda?.baris}>
                    <td className="px-3 py-1.5 text-slate-800">{v.nama}</td>
                    <td className={cn("px-3 py-1.5 text-sm tabular-nums", penanda?.nilai ?? "text-slate-900")}>{v.nilai}</td>
                    <td className="px-3 py-1.5 text-slate-600">{v.satuan || "—"}</td>
                    <td className="px-3 py-1.5 text-slate-600 tabular-nums">{v.rujukanStr}</td>
                    <td className="px-3 py-1.5">{penanda && <Badge className={cn("text-[10px]", penanda.lencana)}>{penanda.label}</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      <PenandaTangan
        baris={[["Analis", hasil.analis], ["Validator", hasil.validator ?? ""], ["Dirilis", hasil.validatedAt ? waktuSingkat(hasil.validatedAt) : ""]]}
        catatan={hasil.catatanValidator}
      />
    </div>
  );
}

export function HasilLab({ kunjunganId, order, onTutup }: { kunjunganId: string; order: LabOrderDTO; onTutup: () => void }) {
  const ambil = useCallback((signal: AbortSignal) => getLabResultForKunjungan(kunjunganId, order.id, signal), [kunjunganId, order.id]);
  return (
    <DialogHasil
      judul="Hasil laboratorium"
      keterangan={`${order.labNama}, ${order.items.length} pemeriksaan, dikirim ${waktuSingkat(order.createdAt)}`}
      ikon={FlaskConical}
      ambil={ambil}
      lencana={lencana}
      onTutup={onTutup}
    >
      {(hasil) => <IsiHasil hasil={hasil} />}
    </DialogHasil>
  );
}
