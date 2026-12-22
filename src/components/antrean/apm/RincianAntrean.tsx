import { Fragment } from "react";
import { jamPraktik } from "@/lib/antrean/apm/tiket";
import { namaTersamar } from "@/lib/antrean/apm/isian";
import type { AntreanRecord } from "@/lib/antrean/types";

export const nomorLoket = (rec: AntreanRecord) => rec.poli === "";
export const labelNomor = (rec: AntreanRecord) => (nomorLoket(rec) ? "Nomor loket admisi" : "Nomor antrean");

/** Data antrean yang aman ditampilkan di layar umum (nama disamarkan, tanpa NIK dan nomor kartu). */
export function rincianAntrean(rec: AntreanRecord): [label: string, nilai: string][] {
  const jam = jamPraktik(rec.kodedokter);
  const penjamin: [string, string] = ["Penjamin", rec.caraBayar === "BPJS" ? "BPJS Kesehatan" : "Umum"];
  // Nomor loket admisi: nama, poliklinik, dan dokter baru diisi petugas.
  if (nomorLoket(rec)) return [["Pasien", "Pasien baru"], penjamin, ["Tanggal", rec.tanggal]];
  return [
    ["Nama", namaTersamar(rec.pasien.nama)],
    ["Poliklinik", rec.poli],
    ["Dokter", rec.dokter],
    ["Jadwal", jam ? `${rec.tanggal}, ${jam}` : rec.tanggal],
    penjamin,
  ];
}

export function RincianAntrean({ rec, denganKode }: { rec: AntreanRecord; denganKode?: boolean }) {
  const baris = rincianAntrean(rec);
  if (denganKode) baris.push(["Kode booking", rec.kodebooking]);
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-lg leading-snug">
      {baris.map(([label, nilai]) => (
        <Fragment key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 font-medium wrap-anywhere tabular-nums">{nilai}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
