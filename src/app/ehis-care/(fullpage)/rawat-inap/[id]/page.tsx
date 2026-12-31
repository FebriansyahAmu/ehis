import type { Metadata } from "next";
import RIRecordResolver from "@/components/rawat-inap/RIRecordResolver";
import RIRecordShell from "@/components/rawat-inap/RIRecordShell";
import { rawatInapPatientDetails } from "@/lib/data";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const demo = rawatInapPatientDetails[id];
  return { title: demo ? `Rawat Inap · ${demo.name}` : "Rawat Inap" };
}

export default async function RIPatientPage({ params }: Params) {
  const { id } = await params;
  const demo = rawatInapPatientDetails[id];
  return demo ? <RIRecordShell key={id} patient={demo} /> : <RIRecordResolver key={id} id={id} area="RawatInap" />;
}
