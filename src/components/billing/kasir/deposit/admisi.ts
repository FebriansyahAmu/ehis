import type { BillingKunjunganRowDTO } from "@/lib/api/billing/cariTagihan";
import type { PasienAdmisi } from "@/lib/billing/depositMock";
import { kelasTagihan, penjaminTagihan } from "../../tagihan/petaTagihan";

export const keAdmisi = ({ kunjunganId, noKunjungan, pasien, kelas, penjaminTipe, waktuKunjungan }: BillingKunjunganRowDTO): PasienAdmisi => ({
  id: kunjunganId,
  noKunjungan,
  pasien,
  kelas: kelasTagihan(kelas, "K3"),
  penjamin: penjaminTagihan(penjaminTipe),
  terdaftarPada: waktuKunjungan,
});
