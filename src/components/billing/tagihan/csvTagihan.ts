import { unduhCsv } from "@/components/bpjs/shared/csv";
import type { BillingKunjunganRowDTO } from "@/lib/api/billing/cariTagihan";
import { localYmd } from "@/lib/time/localTime";
import { labelKelas } from "@/lib/ruangan/jenisRuangan";
import { STATUS_BAYAR, labelUnit, penjaminTagihan } from "./petaTagihan";

const JUDUL = [
  "No. kunjungan", "Tanggal", "Nama", "No. RM", "Unit", "Kelas", "Penjamin", "Nilai tagihan", "Dibayar", "Sisa", "Status", "Finalisasi",
];

const kolom = (b: BillingKunjunganRowDTO) => [
  b.noKunjungan,
  localYmd(b.waktuKunjungan),
  b.pasien.nama,
  b.pasien.noRM,
  labelUnit(b.unit),
  b.kelas && labelKelas(b.kelas),
  penjaminTagihan(b.penjaminTipe).nama,
  b.total,
  b.dibayar,
  b.sisa,
  STATUS_BAYAR[b.billingStatus].label,
  b.lifecycle === "Final" ? "Final" : "Draft",
];

export function unduhTagihan(baris: readonly BillingKunjunganRowDTO[]): void {
  unduhCsv([JUDUL, ...baris.map(kolom)], `tagihan-${localYmd(new Date())}.csv`);
}
