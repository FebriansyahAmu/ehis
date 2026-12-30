import { useCallback, useId, useState } from "react";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import type { AnyNode } from "../ruanganShared";

export function useFormNode<T extends AnyNode>(
  node: T,
  periksa: (node: T) => GalatIsian,
  onSave: (node: T) => void | Promise<void>,
) {
  const id = useId();
  const [form, setForm] = useState<T>(node);
  const [dirty, setDirty] = useState(node.version === undefined);
  const { galat, memproses, lupakanGalat, kirim } = useKirimIsian(id);

  const ubah = useCallback((patch: Partial<T>) => {
    setForm((lama) => ({ ...lama, ...patch }));
    setDirty(true);
    lupakanGalat();
  }, [lupakanGalat]);

  const simpan = (isian: T) =>
    kirim(periksa(isian), async () => {
      await onSave(isian);
      setDirty(false);
    });

  const tanda = (medan: string) => ({
    "aria-invalid": galat[medan] ? (true as const) : undefined,
    "aria-describedby": galat[medan] ? `${kunciMedan(id, medan)}-galat` : undefined,
  });

  const medan = (nama: string) => ({ id: kunciMedan(id, nama), galat: galat[nama] });

  return { id, form, dirty, memproses, galat, ubah, simpan, tanda, medan };
}
