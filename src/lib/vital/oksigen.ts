export const UDARA_RUANG = 21;

export const ALIRAN_KANUL = [1, 2, 3, 4, 5, 6] as const;

export const fio2Kanul = (literPerMenit: number): number => 20 + literPerMenit * 4;
