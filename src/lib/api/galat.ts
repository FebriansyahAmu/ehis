import { ApiError } from "./client";

export const berkode = (e: unknown, kode: string): boolean => e instanceof ApiError && e.code === kode;

export const pesanServer = (e: unknown): string =>
  e instanceof ApiError && e.message ? e.message : "Tidak dapat terhubung ke server";
