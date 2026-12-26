import { useSession } from "@/contexts/SessionContext";
import { useResepKunjungan } from "../useResepKunjungan";
import { InstruksiPerluKonfirmasi } from "./InstruksiPerluKonfirmasi";

function MilikDokter({ kunjunganId }: { kunjunganId: string }) {
  const resep = useResepKunjungan(kunjunganId, 0);
  return <InstruksiPerluKonfirmasi kunjunganId={kunjunganId} resep={resep} className="mb-4 rounded-xl ring-1 ring-amber-200" />;
}

export function InstruksiSesudahPulang({ kunjunganId }: { kunjunganId: string }) {
  const { can } = useSession();
  return can("clinical.resep", "update") ? <MilikDokter kunjunganId={kunjunganId} /> : null;
}
