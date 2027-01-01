export const STATUS_RESUSITASI = ["Penuh", "TanpaRjp", "Kenyamanan"] as const;
export type StatusResusitasi = (typeof STATUS_RESUSITASI)[number];

export const STATUS_DIBATASI = ["TanpaRjp", "Kenyamanan"] as const satisfies readonly StatusResusitasi[];

interface ArtiStatus {
  label: string;
  arti: string;
}

export const ARTI_STATUS: Record<StatusResusitasi, ArtiStatus> = {
  Penuh: { label: "Resusitasi penuh", arti: "Bila jantung atau napas berhenti, RJP dan bantuan hidup lain diberikan." },
  TanpaRjp: { label: "Tanpa RJP", arti: "Bila jantung atau napas berhenti, RJP tidak dilakukan. Perawatan lain tetap diberikan." },
  Kenyamanan: { label: "Perawatan kenyamanan, tanpa RJP", arti: "Perawatan diarahkan untuk meredakan gejala dan mendampingi pasien." },
};

export const BELUM_DITETAPKAN: ArtiStatus = {
  label: "Resusitasi belum ditetapkan",
  arti: "Selama belum ditetapkan dokter, resusitasi tetap dilakukan.",
};

export const artiStatus = (status: StatusResusitasi | null): ArtiStatus => (status ? ARTI_STATUS[status] : BELUM_DITETAPKAN);

export const tanpaResusitasi = (status: StatusResusitasi | null): boolean => status !== null && status !== "Penuh";
