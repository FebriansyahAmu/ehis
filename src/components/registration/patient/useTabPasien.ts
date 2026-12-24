import { useEffect } from "react";
import type { PatientMaster } from "@/lib/data";
import { kenalkanPasien } from "@/lib/tab-kerja/simpananTab";

export function useTabPasien({ id, noRM, name }: Pick<PatientMaster, "id" | "noRM" | "name">): void {
  useEffect(() => kenalkanPasien(id, { nama: name, noRm: noRM }), [id, noRM, name]);
}
