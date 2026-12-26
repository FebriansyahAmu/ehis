import type { ReactNode } from "react";
import { kunciMedan } from "@/lib/ui/fokusMedan";

export function BagianMedan({ awalan, medan, className, children }: { awalan: string; medan: string; className?: string; children: ReactNode }) {
  return <div data-medan={kunciMedan(awalan, medan)} className={className}>{children}</div>;
}
