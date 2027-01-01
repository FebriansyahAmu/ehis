import { TTVKunjungan } from "@/components/shared/medical-records/ttv/TTVKunjungan";
import type { RawatInapPatientDetail } from "@/lib/data";

export default function TTVTab({ patient: { id, ttvHistory } }: { patient: RawatInapPatientDetail }) {
  return <TTVKunjungan kunjunganId={id} contoh={ttvHistory} />;
}
