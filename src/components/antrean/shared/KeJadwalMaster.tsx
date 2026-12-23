import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { Button } from "@/components/ui/button";

export function KeJadwalMaster({ label }: { label: string }) {
  const can = useCan();
  if (!can("master.view", "read") || !can("master.dokter", "read")) return null;
  return (
    <Button asChild variant="secondary" size="xs">
      <Link href="/ehis-master/jadwal-dokter">
        {label}
        <ExternalLink aria-hidden="true" />
      </Link>
    </Button>
  );
}
