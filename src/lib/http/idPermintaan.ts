import { z } from "zod";

const Id = z.uuid();

export function idPermintaan(kunci: string | undefined): string | undefined {
  const hasil = Id.safeParse(kunci);
  return hasil.success ? hasil.data : undefined;
}
