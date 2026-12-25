import type { Metadata } from "next";
import KasirCounterPage from "@/components/billing/kasir/KasirCounterPage";

export const metadata: Metadata = { title: "Kasir Counter · EHIS Billing" };

interface RouteParams {
  searchParams: Promise<{ invoice?: string; mode?: string }>;
}

export default async function Page({ searchParams }: RouteParams) {
  const { invoice, mode } = await searchParams;
  return <KasirCounterPage tautan={invoice ? { id: invoice, mode: mode === "refund" ? "refund" : "bayar" } : null} />;
}
