import type { Metadata } from "next";
import OpnameWorkspace from "@/components/inventory/opname/OpnameWorkspace";

export const metadata: Metadata = { title: "Ruang Hitung Opname — EHIS Inventory" };

// Ruang hitung satu sesi opname. Data dimuat di klien (GET /inventory/opname/:id, izin inventory.opname:read);
// id tak valid / tak ada → komponen menampilkan galat dari server (UUID divalidasi Zod di route API).
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OpnameWorkspace id={id} />;
}
