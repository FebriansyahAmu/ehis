import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { Button } from "@/components/ui/button";
import type { CancelEligibilityDTO } from "@/lib/api/kunjungan";

type Props = Pick<CancelEligibilityDTO, "kunjunganId" | "halangan" | "uangDiterima">;

export function PenahanBatal({ kunjunganId, halangan, uangDiterima }: Props) {
  const can = useCan();

  return (
    <div role="alert" className="flex flex-col items-start gap-2.5 rounded-xl bg-rose-50 p-3 text-xs/relaxed text-rose-900">
      <ul className="flex flex-col gap-2">
        {halangan.map((sebab) => (
          <li key={sebab}>{sebab}.</li>
        ))}
      </ul>
      {uangDiterima > 0 && can("billing.invoice", "read") && (
        <Button asChild size="xs" variant="outline" className="bg-white">
          <Link href={`/ehis-billing/tagihan/kunjungan/${kunjunganId}`}>
            <ReceiptText aria-hidden="true" />
            Buka tagihan
          </Link>
        </Button>
      )}
    </div>
  );
}
