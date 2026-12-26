export const MODALITAS_LABEL: Record<string, string> = {
  XR: "X-Ray",
  US: "USG",
  CT: "CT Scan",
  MR: "MRI",
  MG: "Mammografi",
  RF: "Fluoroskopi",
  DXA: "Densitometri",
  NM: "Kedokteran nuklir",
};

export const labelModalitas = (kode: string): string => MODALITAS_LABEL[kode] ?? "Lainnya";
