import type { ReactNode } from "react";
import { artiStatus } from "@/lib/batas-terapi/status";
import type { LembarTransferData } from "@/lib/schemas/mutasi";
import { waktuSingkat } from "@/lib/time/localTime";

export type BarisKet = readonly [judul: string, isi: ReactNode];

export function DaftarKet({ baris }: { baris: readonly BarisKet[] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs/relaxed">
      {baris.filter(([, isi]) => isi).map(([judul, isi]) => (
        <div key={judul} className="contents">
          <dt className="text-muted-foreground">{judul}</dt>
          <dd className="wrap-anywhere whitespace-pre-line text-slate-900 tabular-nums">{isi}</dd>
        </div>
      ))}
    </dl>
  );
}

const gabung = (bagian: readonly (string | null | undefined | false)[]): string => bagian.filter(Boolean).join(", ");

const ukuran = (nama: string, nilai: number | undefined, satuan = ""): string | null => (nilai === undefined ? null : `${nama} ${nilai}${satuan}`);

const gcs = ({ gcsE, gcsV, gcsM }: LembarTransferData): string | null => (gcsE && gcsV && gcsM ? `GCS ${gcsE + gcsV + gcsM}` : null);

const tekanan = ({ tdSistolik, tdDiastolik }: LembarTransferData): string | null => (tdSistolik && tdDiastolik ? `TD ${tdSistolik}/${tdDiastolik}` : null);

const tulisResusitasi = ({ resusitasi }: LembarTransferData): string | undefined =>
  resusitasi && gabung([artiStatus(resusitasi.status).label, resusitasi.terapi.length > 0 && `terapi dibatasi: ${resusitasi.terapi.join(", ")}`]);

const susunBaris = (l: LembarTransferData): BarisKet[] => [
  ["Waktu transfer", waktuSingkat(l.waktuTransfer)],
  ["Resusitasi saat pindah", tulisResusitasi(l)],
  ["Diagnosis", l.diagnosa],
  ["Keadaan", gabung([l.kondisiUmum, l.kesadaran, gcs(l)])],
  ["Tanda vital", gabung([tekanan(l), ukuran("Nadi", l.nadi), ukuran("RR", l.respirasi), ukuran("SpO₂", l.spo2, "%"), ukuran("Suhu", l.suhu, " °C"), ukuran("Nyeri", l.skalaNyeri, "/10")])],
  ["Alat terpasang", gabung([...l.alatTerpasang, l.alatLain])],
  ["Obat dan cairan", l.obatCairan],
  ["Risiko", gabung(l.risiko)],
  ["Perhatian", l.perhatian],
  ["Dokumen dibawa", gabung(l.dokumenDibawa)],
  ["Pendamping", l.pendamping],
  ["Petugas penerima", l.petugasPenerima],
  ["Catatan", l.catatan],
];

export const IsiLembar = ({ lembar }: { lembar: LembarTransferData }) => <DaftarKet baris={susunBaris(lembar)} />;
