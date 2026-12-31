import type { Jawaban } from "@/lib/intensif/jawaban";

export interface JawabanIntensifDTO {
  id: string;
  jawaban: Jawaban;
  alasan: string | null;
  penilai: string;
  dokter: string;
  disetujuiAt: string | null;
  dijawabAt: string;
}
