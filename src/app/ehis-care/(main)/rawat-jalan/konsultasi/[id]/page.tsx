import { redirect } from "next/navigation";
import { alamatKonsultasi } from "@/components/konsultasi/labelKonsultasi";

export default async function AlamatKonsultasiLama({ params }: { params: Promise<{ id: string }> }) {
  redirect(alamatKonsultasi((await params).id));
}
