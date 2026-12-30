import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import type { LanjutanIsian } from "@/hooks/useIsianDraf";
import { sebutNode } from "@/lib/master/ruangan/drafNode";
import type { AnyNode } from "../ruanganShared";

export function LanjutanNode({ lanjutan, node, onUlang }: { lanjutan: LanjutanIsian | null; node: AnyNode; onUlang: () => void }) {
  if (!lanjutan) return null;

  return (
    <LanjutanDraf
      {...lanjutan}
      namaData={`${sebutNode(node)} ini`}
      judulBuang="Buang isian yang belum disimpan?"
      isian={[node.name]}
      onUlang={onUlang}
    />
  );
}
