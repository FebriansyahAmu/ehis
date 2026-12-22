import { Baby, Bone, Brain, Ear, Eye, HeartPulse, Scissors, Smile, Stethoscope, Wind, type LucideIcon } from "lucide-react";
import type { PoliIconKey } from "@/lib/antrean/onsiteMock";

export const POLI_IKON: Record<PoliIconKey, LucideIcon> = {
  stethoscope: Stethoscope, heart: HeartPulse, lungs: Wind, scalpel: Scissors, brain: Brain,
  baby: Baby, ear: Ear, eye: Eye, bone: Bone, tooth: Smile,
};
