import { dengarkan, type Pendengar } from "@/lib/db/pendengar";
import type { Tx } from "@/lib/db/prisma";

const SALURAN = "ehis_antrean";

export async function siarkan(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_notify(${SALURAN}, '')`;
}

export const dengarkanAntrean = (pendengar: Pendengar): (() => void) => dengarkan(SALURAN, pendengar);
