import { ApiError } from "./client";

export function galatMedan(e: unknown): Readonly<Partial<Record<string, string>>> {
  const medan = e instanceof ApiError ? (e.details as { fields?: unknown } | null | undefined)?.fields : null;
  return medan && typeof medan === "object" ? (medan as Record<string, string>) : {};
}
