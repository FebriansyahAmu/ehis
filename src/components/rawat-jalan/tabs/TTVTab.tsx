import { TTVKunjungan } from "@/components/shared/medical-records/ttv/TTVKunjungan";
import type { RJPatientDetail } from "@/lib/data";

export default function TTVTab({ patient: { id } }: { patient: RJPatientDetail }) {
  return <TTVKunjungan kunjunganId={id} />;
}
