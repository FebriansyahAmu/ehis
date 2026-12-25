import { TTVKunjungan } from "@/components/shared/medical-records/ttv/TTVKunjungan";
import type { RJPatientDetail } from "@/lib/data";

export default function TTVTab({ patient }: { patient: RJPatientDetail }) {
  const { id, vitalSigns, statusKesadaran } = patient;
  return <TTVKunjungan kunjunganId={id} contoh={{ vitalSigns, statusKesadaran }} hideShift />;
}
