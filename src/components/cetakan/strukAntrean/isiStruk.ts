import { barisBerisi, type BarisRincian } from "@/lib/antrean/apm/tiket";

export interface IsiStruk {
  label: string;
  nomor: string;
  rincian: readonly BarisRincian[];
  tujuan: string;
  kodebooking?: string | null;
}

export interface DataStrukPoli {
  nomor: string;
  poli: string;
  nama: string;
  noRm: string;
  dokter: string | null;
  tanggal: string;
  penjamin: string | null;
  kodebooking: string | null;
}

export const strukPoli = (d: DataStrukPoli): IsiStruk => ({
  label: "Nomor antrean poliklinik",
  nomor: d.nomor,
  rincian: barisBerisi([
    ["Nama", d.nama],
    ["No. RM", d.noRm],
    ["Dokter", d.dokter ?? "Belum dipilih"],
    ["Tanggal", d.tanggal],
    ["Penjamin", d.penjamin],
    ["Kode booking", d.kodebooking],
  ]),
  tujuan: `Silakan menuju ${d.poli}`,
  kodebooking: d.kodebooking,
});

export interface DataStrukFarmasi {
  nomor: string;
  nama: string;
  noRm: string;
  poli: string;
}

export const strukFarmasi = ({ nomor, nama, noRm, poli }: DataStrukFarmasi): IsiStruk => ({
  label: "Nomor antrean farmasi",
  nomor,
  rincian: [
    ["Nama", nama],
    ["No. RM", noRm],
    ["Poliklinik", poli],
  ],
  tujuan: "Silakan menunggu di farmasi",
});
