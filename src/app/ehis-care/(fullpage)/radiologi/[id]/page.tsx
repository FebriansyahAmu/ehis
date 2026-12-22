import type { Metadata } from "next";
import RadOrderWorkspace from "@/components/rad/RadOrderWorkspace";

export const metadata: Metadata = { title: "Rad · Detail Order" };

// Order, ekspertise, dan akuisisi dibaca di client (auth cookie + ABAC) oleh RadOrderWorkspace.
export default async function RadOrderDetailPage(
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return <RadOrderWorkspace id={id} />;
}
