import type { Metadata } from "next";
import RJRecordResolver from "@/components/rawat-jalan/RJRecordResolver";
import RJRecordShell from "@/components/rawat-jalan/RJRecordShell";
import { rawatJalanPatientDetails } from "@/lib/data";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const demo = rawatJalanPatientDetails[id];
  return { title: demo ? `Rawat Jalan · ${demo.name}` : "Rawat Jalan" };
}

export default async function RJPatientPage({ params }: Params) {
  const { id } = await params;
  const demo = rawatJalanPatientDetails[id];
  return demo ? <RJRecordShell key={id} patient={demo} /> : <RJRecordResolver key={id} id={id} />;
}
