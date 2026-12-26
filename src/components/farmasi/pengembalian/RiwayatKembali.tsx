import { useState } from "react";
import { CheckCircle2, Clock3 } from "lucide-react";
import { DialogIsian } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { KondisiObat, PengembalianDTO, PengembalianItemDTO } from "@/lib/schemas/pengembalian/pengembalian";
import { waktuSingkat } from "@/lib/time/localTime";
import { TandaObat } from "../TandaObat";
import { LABEL_KONDISI } from "./isianKembali";

function hasilPeriksa({ jumlah, satuan, diterima }: PengembalianItemDTO): string {
  if (!diterima) return "";
  const selisih = diterima.jumlah < jumlah ? ` dari ${jumlah}` : "";
  const kondisi = LABEL_KONDISI[diterima.kondisi as KondisiObat] ?? diterima.kondisi;
  const tagihan = diterima.dikreditkan ? "tagihan berkurang" : "tetap ditagihkan";
  return `Diterima ${diterima.jumlah}${selisih} ${satuan}, ${kondisi.toLowerCase()}, ${tagihan}`;
}

function Dokumen({ dokumen, onBatal }: { dokumen: PengembalianDTO; onBatal?: () => void }) {
  const { menunggu, penerima, saksi, diperiksa, penyerah, createdAt, catatan, items } = dokumen;
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-medium text-slate-900">
          {menunggu
            ? <Clock3 aria-hidden="true" className="size-3.5 shrink-0 text-amber-700" />
            : <CheckCircle2 aria-hidden="true" className="size-3.5 shrink-0 text-emerald-700" />}
          {menunggu ? "Menunggu diperiksa Farmasi" : `Diterima ${penerima ?? "Farmasi"}`}
        </p>
        {onBatal && (
          <Button type="button" variant="ghost" size="xs" onClick={onBatal} className={`${SENTUH} text-rose-700 hover:bg-rose-50 hover:text-rose-800`}>Batalkan</Button>
        )}
      </div>
      <p className="text-[11px] text-slate-600 tabular-nums">
        Dikirim {penyerah}, {waktuSingkat(createdAt)}
        {diperiksa && `. Diperiksa ${waktuSingkat(diperiksa)}`}
        {saksi && ` bersama ${saksi}`}
      </p>
      <ul className="mt-1.5 space-y-1.5">
        {items.map((i) => (
          <li key={i.id} className="text-xs text-slate-800">
            <span className="flex flex-wrap items-center gap-1.5">{i.namaObat}<TandaObat {...i} /><span className="tabular-nums">{i.jumlah} {i.satuan}</span></span>
            {i.diterima && <span className="block text-[11px] text-slate-600 tabular-nums">{hasilPeriksa(i)}</span>}
          </li>
        ))}
      </ul>
      {catatan && <p className="mt-1.5 text-[11px] text-slate-700">Catatan: {catatan}</p>}
    </li>
  );
}

export function RiwayatKembali({ dokumen, onBatal }: { dokumen: PengembalianDTO[]; onBatal: (id: string) => Promise<void> }) {
  const [dibatalkan, setDibatalkan] = useState<string | null>(null);
  return (
    <section aria-labelledby="riwayat-kembali" className="min-w-0 rounded-xl bg-white ring-1 ring-slate-200">
      <h3 id="riwayat-kembali" className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-900">Sudah dikirim</h3>
      {dokumen.length === 0
        ? <p className="px-4 py-6 text-center text-xs text-slate-600">Belum ada obat yang dikembalikan</p>
        : (
          <ul className="divide-y divide-slate-100">
            {dokumen.map((d) => <Dokumen key={d.id} dokumen={d} onBatal={d.menunggu ? () => setDibatalkan(d.id) : undefined} />)}
          </ul>
        )}
      {dibatalkan && (
        <DialogIsian
          buka
          onBuka={(buka) => { if (!buka) setDibatalkan(null); }}
          judul="Batalkan pengembalian ini?"
          deskripsi="Obatnya tetap tercatat di ruangan. Anda bisa mengirim pengembalian baru."
          simpan="Batalkan pengembalian"
          onSimpan={() => onBatal(dibatalkan).then(() => null, pesanGalat)}
        >
          {null}
        </DialogIsian>
      )}
    </section>
  );
}
