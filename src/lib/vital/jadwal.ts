const MENIT_MS = 60_000;

export interface JatuhTempo {
  jatuhTempoAt: Date;
  lewatMenit: number;
}

export function jatuhTempo(acuan: Date, jedaMenit: number, kini: Date): JatuhTempo {
  const jatuhTempoAt = new Date(acuan.getTime() + jedaMenit * MENIT_MS);
  return { jatuhTempoAt, lewatMenit: Math.max(0, Math.floor((kini.getTime() - jatuhTempoAt.getTime()) / MENIT_MS)) };
}

export const JEDA_TRIASE_MENIT = { P1: 15, P2: 30, P3: 60, P4: 60 } as const;
