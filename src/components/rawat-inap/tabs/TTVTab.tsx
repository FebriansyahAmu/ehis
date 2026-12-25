import { TTVKunjungan } from "@/components/shared/medical-records/ttv/TTVKunjungan";
import type { RawatInapPatientDetail } from "@/lib/data";

export default function TTVTab({ patient }: { patient: RawatInapPatientDetail }) {
  const { id, vitalSigns, statusKesadaran, ttvHistory: history } = patient;
  return <TTVKunjungan kunjunganId={id} contoh={{ vitalSigns, statusKesadaran, history }} />;
}
