import { Fragment } from "react";
import { jamPraktik } from "@/lib/antrean/apm/tiket";
import { namaTersamar } from "@/lib/antrean/apm/isian";
import type { TempatLoket } from "@/lib/antrean/loketAntrean";
import type { AntreanRecord } from "@/lib/antrean/types";

export const nomorLoket = (rec: AntreanRecord) => rec.poli === "";
/** Pasien masih mengantre di loket admisi, jadi loketnya perlu disebut. */
const menungguLoket = (rec: AntreanRecord) => rec.status === "MenungguAdmisi";
export const labelNomor = (rec: AntreanRecord, tempat: TempatLoket | null) =>
  tempat && menungguLoket(rec) ? `Nomor antrean ${tempat.loket.nama}` : "Nomor antrean";

/** Pos berloket satu sering dinamai sama dengan loketnya; namanya cukup disebut sekali. */
const namaTempat = ({ pos, loket }: TempatLoket) => (pos.nama.startsWith(loket.nama) ? pos.nama : `${loket.nama}, ${pos.nama}`);

/** Data antrean yang aman ditampilkan di layar umum (nama disamarkan, tanpa NIK dan nomor kartu). */
export function rincianAntrean(rec: AntreanRecord, tempat: TempatLoket | null = null): [label: string, nilai: string][] {
  const jam = jamPraktik(rec.kodedokter);
  const loket: [string, string][] = tempat && menungguLoket(rec) ? [["Loket", namaTempat(tempat)]] : [];
  const penjamin: [string, string] = ["Penjamin", rec.caraBayar === "BPJS" ? "BPJS Kesehatan" : "Umum"];
  // Nomor loket admisi: nama, poliklinik, dan dokter baru diisi petugas.
  if (nomorLoket(rec)) return [...loket, ["Pasien", "Pasien baru"], penjamin, ["Tanggal", rec.tanggal]];
  return [
    ...loket,
    ["Nama", namaTersamar(rec.pasien.nama)],
    ["Poliklinik", rec.poli],
    ["Dokter", rec.dokter],
    ["Jadwal", jam ? `${rec.tanggal}, ${jam}` : rec.tanggal],
    penjamin,
  ];
}

export function RincianAntrean({ rec, tempat, denganKode }: { rec: AntreanRecord; tempat?: TempatLoket | null; denganKode?: boolean }) {
  const baris = rincianAntrean(rec, tempat);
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
