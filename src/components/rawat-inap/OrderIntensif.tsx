import Link from "next/link";
import { ArrowRight, HeartPulse } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { BAGIAN } from "@/lib/intensif/bagian";
import { HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import { cn } from "@/lib/ui/utils";

export function OrderIntensif({ jumlah }: { jumlah: number }) {
  if (jumlah === 0) return null;
  return (
    <section aria-label="Order ruangan intensif" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white px-4 py-3 shadow-xs">
      <HeartPulse aria-hidden="true" className="size-4 shrink-0 text-slate-500" />
      <p className="min-w-0 flex-1 basis-56 text-xs text-slate-700 tabular-nums">{jumlah} pasien menunggu masuk ruangan intensif, diterima di Perawatan Intensif</p>
      <Button asChild variant="outline" size="xs" className={cn(SENTUH, "bg-white")}>
        <Link href={`${HALAMAN_AREA.Intensif.href}#${BAGIAN.menunggu}`}>Buka daftarnya<ArrowRight aria-hidden="true" /></Link>
      </Button>
    </section>
  );
}
