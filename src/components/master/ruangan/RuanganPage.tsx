"use client";

import { KerangkaModul } from "@/components/layout/KerangkaModul";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useMuat } from "@/hooks/useMuat";
import { getTree } from "@/lib/api/ruangan";
import { RuangKerjaRuangan } from "./RuangKerjaRuangan";
import type { AnyNode } from "./ruanganShared";

const ambilPohon = (signal: AbortSignal): Promise<AnyNode[]> => getTree(signal);

export default function RuanganPage({ awal }: { awal: AnyNode[] | null }) {
  return awal ? <RuangKerjaRuangan awal={awal} /> : <MuatRuangan />;
}

function MuatRuangan() {
  const { data, galat, memuat, muat } = useMuat(ambilPohon);

  if (data) return <RuangKerjaRuangan awal={data} />;
  if (memuat || !galat) return <KerangkaModul />;
  return <GalatSederhana judul="Data ruangan belum bisa dimuat" pesan={galat} onUlang={() => void muat()} className="m-6" />;
}
