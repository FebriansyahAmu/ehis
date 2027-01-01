import type { KonsultasiCreateInput, KonsultasiUrgency } from "@/lib/schemas/konsultasi/konsultasi";

export interface IsianKonsultasi {
  urgency: KonsultasiUrgency;
  smfId: string;
  dokter: { pegawaiId: string; nama: string } | null;
  situation: string;
  background: string;
  assessment: string;
  recommendation: string;
}

export const KONSULTASI_KOSONG: IsianKonsultasi = {
  urgency: "Rutin", smfId: "", dokter: null, situation: "", background: "", assessment: "", recommendation: "",
};

export const isiKonsultasi = ({ dokter, background, assessment, ...isian }: IsianKonsultasi): KonsultasiCreateInput => ({
  ...isian,
  konsultanPegawaiId: dokter?.pegawaiId ?? null,
  background: background.trim() || undefined,
  assessment: assessment.trim() || undefined,
});
