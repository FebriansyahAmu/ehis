import { BedDouble } from "lucide-react";

export function BilahMenungguAdmisi() {
  return (
    <p className="mb-4 flex items-start gap-2.5 rounded-xl bg-sky-50 px-4 py-2.5 text-xs/relaxed text-sky-950 ring-1 ring-sky-200 ring-inset">
      <BedDouble aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-sky-700" />
      <span><strong className="font-semibold">Pasien menunggu didaftarkan rawat inap.</strong> Kunjungan IGD-nya sudah selesai, tetapi rekam medisnya tetap bisa diisi selama pasien menempati bed ini.</span>
    </p>
  );
}
