// Ringkasan data kepulangan yang sudah tercatat (disposisi terakhir) — dipakai dialog
// Batal Selesai / Selesaikan Kembali dan kartu di tab Pasien Pulang.

import { cn } from "@/lib/ui/utils";
import { JENIS_DISPOSISI_LABEL, fmtWaktu, waktuKeluarTercatat, type DisposisiDTO } from "./selesaiShared";

export default function RingkasanDisposisi({
  disposisi,
  waktuKeluar,
  className,
}: {
  disposisi: DisposisiDTO;
  /** Waktu keluar yang berlaku (kunjungan.selesaiAt); absen → waktu di disposisi. */
  waktuKeluar?: string | null;
  className?: string;
}) {
  const baris: { label: string; nilai: string }[] = [
    { label: "Disposisi", nilai: JENIS_DISPOSISI_LABEL[disposisi.jenis] ?? disposisi.jenis },
    {
      label: disposisi.jenis === "Meninggal" ? "Waktu meninggal" : "Waktu keluar",
      nilai: fmtWaktu(waktuKeluarTercatat(disposisi, waktuKeluar)),
    },
    { label: "Kondisi umum", nilai: disposisi.kondisiUmum || "—" },
    { label: "Dokter", nilai: disposisi.dokter || "—" },
  ];
  const { kematian } = disposisi;
  if (kematian) {
    baris.push(
      { label: "Penyebab langsung", nilai: kematian.sebabLangsung },
      { label: "Dinyatakan meninggal oleh", nilai: kematian.pemeriksa.nama },
      { label: "Jenis kematian", nilai: kematian.jenis },
      { label: "Penerima jenazah", nilai: `${kematian.penerima.nama} (${kematian.penerima.hubungan})` },
    );
  }

  return (
    <dl className={cn("grid grid-cols-2 gap-x-4 gap-y-2 text-xs", className)}>
      {baris.map((b) => (
        <div key={b.label} className="min-w-0">
          <dt className="text-[11px] text-slate-500">{b.label}</dt>
          <dd className="truncate font-medium text-slate-800 tabular-nums">{b.nilai}</dd>
        </div>
      ))}
      {disposisi.diagnosaKeluar.length > 0 && (
        <div className="col-span-full min-w-0">
          <dt className="text-[11px] text-slate-500">Diagnosa keluar</dt>
          <dd className="mt-0.5 flex flex-wrap gap-1">
            {disposisi.diagnosaKeluar.map((d, i) => (
              <span key={`${d}-${i}`} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                {d}
              </span>
            ))}
          </dd>
        </div>
      )}
    </dl>
  );
}
