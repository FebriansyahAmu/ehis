export const BUTIR_ALERGI = "klin-rotd";

export const tandaiAlergi = <T extends { klinis: Record<string, boolean> }>(jawaban: T): T => ({
  ...jawaban,
  klinis: { ...jawaban.klinis, [BUTIR_ALERGI]: false },
});
