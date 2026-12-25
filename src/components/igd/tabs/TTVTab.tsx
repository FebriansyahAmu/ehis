import { TTVKunjungan } from "@/components/shared/medical-records/ttv/TTVKunjungan";
import type { IGDPatientDetail } from "@/lib/data";

export default function TTVTab({ patient }: { patient: IGDPatientDetail }) {
  const { id, vitalSigns, statusKesadaran, ttvHistory: history, triage } = patient;
  return <TTVKunjungan kunjunganId={id} contoh={{ vitalSigns, statusKesadaran, history }} triage={triage} />;
}
