import { rupiah } from "@/lib/billing/uangPasien";
import { KATEGORI_CATATAN, LABEL_CATATAN, type JumlahCatatan } from "./catatanKlinis";

const BISA_DIBATALKAN = ["Registered", "Queued", "InService"];

export interface KeadaanBatal {
  status: string;
  catatan: JumlahCatatan;
  uangDiterima: number;
}

export const statusBisaBatal = (status: string): boolean => BISA_DIBATALKAN.includes(status);

export function halanganBatal({ status, catatan, uangDiterima }: KeadaanBatal): string[] {
  if (!statusBisaBatal(status)) return ["Kunjungan yang sudah selesai atau dibatalkan tidak bisa dibatalkan lagi"];

  const terisi = KATEGORI_CATATAN.filter((kategori) => catatan[kategori] > 0).map((kategori) => LABEL_CATATAN[kategori]);
  const halangan: string[] = [];
  if (terisi.length > 0) {
    halangan.push(
      `Rekam medisnya sudah diisi: ${terisi.join(", ")}. Akhiri lewat Selesaikan Kunjungan. Bila isinya hanya order yang keliru, batalkan ordernya dahulu`,
    );
  }
  if (uangDiterima > 0) {
    halangan.push(
      terisi.length > 0
        ? `Pasien juga sudah membayar ${rupiah(uangDiterima)}`
        : `Pasien sudah membayar ${rupiah(uangDiterima)}. Kunjungan baru bisa dibatalkan sesudah uangnya dikembalikan di Kasir`,
    );
  }
  return halangan;
}
