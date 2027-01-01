import { TTVKunjungan } from "@/components/shared/medical-records/ttv/TTVKunjungan";
import type { IGDPatientDetail } from "@/lib/data";

export default function TTVTab({ patient: { id, ttvHistory, triage } }: { patient: IGDPatientDetail }) {
  return <TTVKunjungan kunjunganId={id} contoh={ttvHistory} triage={triage} />;
}
