const MENIT_MS = 60_000;

export interface JatuhTempo {
  jatuhTempoAt: Date;
  lewatMenit: number;
}

export const saatBerikutnya = (acuan: Date, jedaMenit: number): Date => new Date(acuan.getTime() + jedaMenit * MENIT_MS);

export const menitLewat = (jatuhTempoAt: Date, kini: Date): number => Math.max(0, Math.floor((kini.getTime() - jatuhTempoAt.getTime()) / MENIT_MS));

export function jatuhTempo(acuan: Date, jedaMenit: number, kini: Date): JatuhTempo {
  const jatuhTempoAt = saatBerikutnya(acuan, jedaMenit);
  return { jatuhTempoAt, lewatMenit: menitLewat(jatuhTempoAt, kini) };
}

export const JEDA_TRIASE_MENIT = { P1: 15, P2: 30, P3: 60, P4: 60 } as const;
