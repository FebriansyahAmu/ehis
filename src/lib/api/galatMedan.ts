import { ApiError } from "./client";

export function galatMedan(e: unknown): Readonly<Partial<Record<string, string>>> {
  if (!(e instanceof ApiError)) return {};
  const isian = e.fieldErrors();
  if (isian.length > 0) return Object.fromEntries([...isian].reverse().map(({ path = "", message }) => [path, message]));
  const medan = (e.details as { fields?: unknown } | null | undefined)?.fields;
  return medan && typeof medan === "object" ? (medan as Record<string, string>) : {};
}
