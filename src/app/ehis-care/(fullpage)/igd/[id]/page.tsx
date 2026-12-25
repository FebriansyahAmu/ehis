import type { Metadata } from "next";
import IGDRecordResolver from "@/components/igd/IGDRecordResolver";
import IGDRecordShell from "@/components/igd/IGDRecordShell";
import { igdPatientDetails } from "@/lib/data";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const demo = igdPatientDetails[id];
  return { title: demo ? `IGD · ${demo.name}` : "IGD" };
}

export default async function IGDPatientPage({ params }: Params) {
  const { id } = await params;
  const demo = igdPatientDetails[id];
  return demo ? <IGDRecordShell key={id} patient={demo} /> : <IGDRecordResolver key={id} id={id} />;
}
