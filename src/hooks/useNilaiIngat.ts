import { useEffect, useState } from "react";
import type { Ingatan } from "@/lib/ingatan/ingatan";

export function useNilaiIngat<T>(ingatan: Ingatan<T>, kunci: string, awal: T, utamakan: T | null = null) {
  const [nilai, setNilai] = useState<T>(() => utamakan ?? ingatan.ambil(kunci) ?? awal);

  useEffect(() => () => ingatan.simpan(kunci, nilai), [ingatan, kunci, nilai]);

  return [nilai, setNilai] as const;
}
