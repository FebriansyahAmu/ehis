import type { z } from "zod";

export type GalatIsian = Readonly<Record<string, string | undefined>>;

export function galatIsian(hasil: z.ZodSafeParseResult<unknown>): GalatIsian {
  if (hasil.success) return {};
  return Object.fromEntries([...hasil.error.issues].reverse().map(({ path, message }) => [path.join("."), message]));
}
