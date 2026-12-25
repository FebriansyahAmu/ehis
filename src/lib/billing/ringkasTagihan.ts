import type { BillingKunjunganRowDTO, RingkasanTagihanDTO, AngkaTagihan } from "@/lib/schemas/billing/projection";
import { cocokStatus } from "./saringanTagihan";

function angka(baris: readonly BillingKunjunganRowDTO[]): AngkaTagihan {
  return baris.reduce(
    (jumlah, { total, sisa }) => ({ jumlah: jumlah.jumlah + 1, total: jumlah.total + total, sisa: jumlah.sisa + sisa }),
    { jumlah: 0, total: 0, sisa: 0 },
  );
}

export function ringkasTagihan(
  baris: readonly BillingKunjunganRowDTO[],
  { terbesar, terpotong }: { terbesar: number; terpotong: boolean },
): RingkasanTagihanDTO {
  const berstatus = (status: Parameters<typeof cocokStatus>[0]) => baris.filter((b) => cocokStatus(status, b));
  const belumLunas = berstatus("belum-lunas");
  return {
    semua: angka(baris),
    perStatus: {
      "belum-lunas": angka(belumLunas),
      "dibayar-sebagian": angka(berstatus("dibayar-sebagian")),
      lunas: angka(berstatus("lunas")),
      "tanpa-biaya": angka(berstatus("tanpa-biaya")),
    },
    terbesar: belumLunas.toSorted((a, b) => b.sisa - a.sisa).slice(0, terbesar),
    terpotong,
  };
}
