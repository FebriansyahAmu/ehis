import type { Metadata } from "next";
import RadOrderWorkspace from "@/components/rad/RadOrderWorkspace";

export const metadata: Metadata = { title: "Rad · Detail Order" };

export default async function RadOrderDetailPage(
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return <RadOrderWorkspace key={id} id={id} />;
}
