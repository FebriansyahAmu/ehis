import { barisBerisi, type BarisRincian } from "@/lib/antrean/apm/tiket";

export interface IsiStruk {
  label: string;
  nomor: string;
  rincian: readonly BarisRincian[];
  tujuan: string;
  qr?: QrStruk;
}

export interface QrStruk {
  kode: string;
  petunjuk: string;
}

const PINDAI_FARMASI = "Pindai di anjungan farmasi untuk mengambil nomor obat";
const PINDAI_CHECKIN = "Pindai di anjungan pendaftaran saat datang";

export const qrFarmasi = (kode: string): QrStruk => ({ kode, petunjuk: PINDAI_FARMASI });

export interface DataStrukPoli {
  nomor: string;
  poli: string;
  nama: string;
  noRm: string;
  dokter: string | null;
  tanggal: string;
  penjamin: string | null;
  kodebooking: string | null;
  booking: boolean;
}

function qrPoli({ kodebooking, booking }: DataStrukPoli): QrStruk | undefined {
  if (!kodebooking) return undefined;
  return booking ? { kode: kodebooking, petunjuk: PINDAI_CHECKIN } : qrFarmasi(kodebooking);
}

export const strukPoli = (d: DataStrukPoli): IsiStruk => ({
  label: "Nomor antrean poliklinik",
  nomor: d.nomor,
  rincian: barisBerisi([
    ["Nama", d.nama],
    ["No. RM", d.noRm],
    ["Poliklinik", d.booking ? d.poli : null],
    ["Dokter", d.dokter ?? "Belum dipilih"],
    ["Tanggal", d.tanggal],
    ["Penjamin", d.penjamin],
    ["Kode booking", d.kodebooking],
  ]),
  tujuan: d.booking ? `Check-in dahulu pada ${d.tanggal}` : `Silakan menuju ${d.poli}`,
  qr: qrPoli(d),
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
