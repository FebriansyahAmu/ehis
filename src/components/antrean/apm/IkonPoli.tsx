import {
  Baby,
  Bone,
  Brain,
  Ear,
  Eye,
  HeartPulse,
  Scissors,
  Smile,
  Stethoscope,
  Wind,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

const IKON_POLI: Partial<Record<string, LucideIcon>> = {
  JAN: HeartPulse,
  PAR: Wind,
  BED: Scissors,
  SAR: Brain,
  ANA: Baby,
  OBG: Baby,
  THT: Ear,
  MAT: Eye,
  ORT: Bone,
  GIG: Smile,
};

export const ikonPoli = (kode: string): LucideIcon => IKON_POLI[kode] ?? Stethoscope;

export function IkonPoli({ kode, ...props }: LucideProps & { kode: string }) {
  const Ikon = IKON_POLI[kode] ?? Stethoscope;
  return <Ikon aria-hidden {...props} />;
}
