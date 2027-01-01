import { CircleDashed, HandHeart, HeartOff, HeartPulse, type LucideIcon } from "lucide-react";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { ARTI_STATUS, type StatusResusitasi } from "@/lib/batas-terapi/status";
import type { RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";

interface TampilanStatus {
  ikon: LucideIcon;
  nada: Extract<BadgeTone, "emerald" | "rose" | "slate">;
}

const TAMPILAN: Record<StatusResusitasi, TampilanStatus> = {
  Penuh: { ikon: HeartPulse, nada: "emerald" },
  TanpaRjp: { ikon: HeartOff, nada: "rose" },
  Kenyamanan: { ikon: HandHeart, nada: "rose" },
};

const BELUM: TampilanStatus = { ikon: CircleDashed, nada: "slate" };

export const catatanLama = ({ sebelumnya }: RingkasResusitasiDTO): string | null =>
  sebelumnya?.perawatanIni ? `Formulir lama: ${ARTI_STATUS[sebelumnya.status].label}, perlu ditetapkan dokter` : null;

export const tampilanStatus = (status: StatusResusitasi | null): TampilanStatus => (status ? TAMPILAN[status] : BELUM);
