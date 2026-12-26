const LABEL_UNIT: Record<string, string> = { IGD: "IGD", RawatInap: "Rawat inap", RawatJalan: "Rawat jalan" };

export const labelUnit = (unit: string): string => LABEL_UNIT[unit] ?? unit;
