import { useCallback } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/contexts/SessionContext";
import { useMuat } from "@/hooks/useMuat";
import { buatTambahanLab, getTambahanLab } from "@/lib/api/lab/tambahan";
import { kirimSekali } from "@/lib/draf/kirimSekali";
import type { LabOrderDTO } from "@/lib/schemas/lab/labOrder";
import type { TambahanLabBody } from "@/lib/schemas/lab/tambahan";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import AssignmentGuardBanner from "../../AssignmentGuardBanner";
import { useLabRoster } from "../../useLabRoster";
import { FormTambahan } from "./FormTambahan";

function BarisTambahan({ order }: { order: LabOrderDTO }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-900">{order.items.map((i) => i.namaTes).join(", ")}</p>
        <p className="text-[11px] text-slate-600">{[waktuSingkat(order.createdAt), order.peminta && `diminta ${order.peminta}`, order.status].filter(Boolean).join(" · ")}</p>
      </div>
      <Button asChild variant="outline" size="xs" className={SENTUH}>
        <Link href={`/ehis-care/laboratorium/${order.id}`}>
          Buka
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </li>
  );
}

export function TambahanPane({ labOrderId }: { labOrderId: string }) {
  const { session } = useSession();
  const { loading, isAssigned } = useLabRoster(labOrderId);
  const { data, galat, muat } = useMuat(useCallback((signal: AbortSignal) => getTambahanLab(labOrderId, signal), [labOrderId]));
  const bertugas = !!session && (session.isSuperuser || session.isGlobal || isAssigned(session.pegawaiId));

  async function buat(isi: TambahanLabBody) {
    const order = await kirimSekali(`tambahan-lab:${labOrderId}`, isi, (input, id) => buatTambahanLab(labOrderId, input, id));
    toast.success("Order tambahan dibuat", `${order.items.length} pemeriksaan masuk worklist dan siap diisi hasilnya`);
    await muat();
  }

  return (
    <section data-accent="sky" aria-labelledby="judul-tambahan" className="@container space-y-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
      <div>
        <h2 id="judul-tambahan" className="text-sm font-semibold text-slate-900">Pemeriksaan tambahan</h2>
        <p className="text-[11px] text-slate-600">
          Memakai sampel yang sudah ada, atas permintaan dokter. Dibuat sebagai order sendiri supaya hasil dan tagihannya tercatat.
          {data && ` Sampel diterima ${waktuSingkat(data.sampelAt)}.`}
        </p>
      </div>
      <GalatMuatan sebutan="Pemeriksaan tambahan" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && <Skeleton className="h-40 w-full" />}
      {data && data.dibuat.length > 0 && (
        <div>
          <h3 className="text-xs font-medium text-slate-700">Sudah dibuat dari sampel ini</h3>
          <ul className="divide-y divide-slate-100">{data.dibuat.map((o) => <BarisTambahan key={o.id} order={o} />)}</ul>
        </div>
      )}
      {data?.halangan && (
        <Alert role="note" className="border-0 bg-amber-50 p-3 text-amber-950">
          <AlertDescription className="text-xs text-current">{data.halangan}</AlertDescription>
        </Alert>
      )}
      {!loading && !bertugas && <AssignmentGuardBanner message="Hanya petugas yang ditugaskan ke Laboratorium yang bisa membuat order tambahan." />}
      {data && !data.halangan && <FormTambahan data={data} boleh={bertugas} onMuat={muat} onBuat={buat} />}
    </section>
  );
}
