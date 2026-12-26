import { useCallback } from "react";
import { AlertCircle, ScanLine, ShieldCheck } from "lucide-react";
import type { RadOrderDTO } from "@/lib/api/rad/radOrder";
import { getRadResultForKunjungan, type RadResultDTO } from "@/lib/api/rad/radResult";
import { waktuSingkat } from "@/lib/time/localTime";
import { DialogHasil, PenandaTangan, type Lencana } from "../order/DialogHasil";

const lencana = ({ criticalFindings }: RadResultDTO): Lencana[] =>
  criticalFindings.length > 0 ? [{ teks: `${criticalFindings.length} temuan kritis`, gaya: "bg-rose-100 text-rose-800" }] : [];

function IsiHasil({ hasil }: { hasil: RadResultDTO }) {
  const bagian = [
    ["Indikasi klinis", hasil.indikasiKlinis],
    ["Teknik pemeriksaan", hasil.teknik],
    ["Temuan", hasil.temuan],
    ["Kesan", hasil.kesan],
    ["Saran", hasil.saran],
  ].filter(([, isi]) => isi?.trim());

  return (
    <div className="space-y-3">
      {bagian.length === 0 && <p className="py-6 text-center text-xs text-slate-600">Laporan ekspertise belum tersedia.</p>}
      {bagian.map(([judul, isi]) => (
        <section key={judul} className="overflow-hidden rounded-xl ring-1 ring-slate-200">
          <h4 className="bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700">{judul}</h4>
          <p className="px-3 py-2.5 text-[13px]/relaxed whitespace-pre-wrap text-slate-800">{isi}</p>
        </section>
      ))}

      {hasil.criticalFindings.length > 0 && (
        <section className="rounded-xl bg-rose-50 px-3.5 py-3 text-xs text-rose-900 ring-1 ring-rose-200 ring-inset">
          <h4 className="flex items-center gap-1.5 font-semibold"><AlertCircle aria-hidden="true" className="size-3.5" /> Temuan kritis</h4>
          <ul className="mt-2 space-y-2">
            {hasil.criticalFindings.map((f, i) => (
              <li key={f.id ?? i}>
                <p className="font-semibold">{f.kategori}</p>
                {f.deskripsi && <p>{f.deskripsi}</p>}
                {(f.metode || f.namaDokter || f.jamLapor) && (
                  <p className="text-[11px]">
                    Dilaporkan {[f.metode && `lewat ${f.metode}`, f.namaDokter && `ke ${f.namaDokter}`, f.jamLapor && `jam ${f.jamLapor}`, f.pelapor && `oleh ${f.pelapor}`].filter(Boolean).join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <PenandaTangan
        baris={[
          ["Radiografer", hasil.radiografer ?? ""],
          ["Dokter radiologi", hasil.radiolog || (hasil.validator ?? "")],
          ["Dirilis", hasil.validatedAt ? waktuSingkat(hasil.validatedAt) : ""],
        ]}
        catatan={hasil.catatanValidator}
      >
        {hasil.validatedAt && hasil.radiolog && (
          <p className="flex items-center gap-1.5 border-t border-slate-200 pt-2.5 font-medium text-emerald-800">
            <ShieldCheck aria-hidden="true" className="size-3.5" /> Ditandatangani elektronik oleh {hasil.radiolog}
          </p>
        )}
      </PenandaTangan>
    </div>
  );
}

export function HasilRad({ kunjunganId, order, onTutup }: { kunjunganId: string; order: RadOrderDTO; onTutup: () => void }) {
  const ambil = useCallback((signal: AbortSignal) => getRadResultForKunjungan(kunjunganId, order.id, signal), [kunjunganId, order.id]);
  return (
    <DialogHasil
      judul="Hasil radiologi"
      keterangan={`${order.radNama}, ${order.items.length} pemeriksaan, dikirim ${waktuSingkat(order.createdAt)}`}
      ikon={ScanLine}
      ambil={ambil}
      lencana={lencana}
      onTutup={onTutup}
    >
      {(hasil) => <IsiHasil hasil={hasil} />}
    </DialogHasil>
  );
}
