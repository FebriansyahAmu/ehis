import { useState } from "react";
import { Building2, DoorOpen } from "lucide-react";
import { KonfirmasiBuang } from "@/components/shared/draf/KonfirmasiBuang";
import { DRAF_NODE, sebutNode } from "@/lib/master/ruangan/drafNode";
import ConfirmDialog from "./ConfirmDialog";
import DetailPanel from "./DetailPanel";
import { RingkasanRuangan } from "./RingkasanRuangan";
import TreePanel from "./TreePanel";
import { useRuangan } from "./useRuangan";
import type { AnyNode } from "./ruanganShared";

export function RuangKerjaRuangan({ awal }: { awal: AnyNode[] }) {
  const { nodes, tersimpan, terpilih, berdraf, tujuan, pilih, tambah, pindah, tetap, hapus, ...aksi } = useRuangan(awal);
  const [akanDihapus, setAkanDihapus] = useState<AnyNode | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  async function jalankanHapus() {
    if (!akanDihapus) return;
    setMenghapus(true);
    await hapus(akanDihapus);
    setMenghapus(false);
    setAkanDihapus(null);
  }

  return (
    <div className="flex flex-col gap-4 p-6 lg:h-full">
      <header>
        <p className="text-[10px] font-semibold tracking-widest text-teal-700 uppercase">EHIS Master</p>
        <h1 className="mt-0.5 text-base font-bold text-slate-900">Unit & Ruangan</h1>
        <p className="mt-0.5 text-[11px] text-slate-600">Susunan rumah sakit, unit, dan ruangan. Bed diatur di dalam ruangannya.</p>
      </header>

      <RingkasanRuangan nodes={tersimpan} />

      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
        <TreePanel nodes={nodes} selectedId={terpilih?.id ?? null} berdraf={berdraf} onSelect={pilih} onTambah={tambah} />
        <DetailPanel selected={terpilih} nodes={nodes} aksi={{ ...aksi, hapus: setAkanDihapus }} />
      </div>

      {tujuan && terpilih && (
        <KonfirmasiBuang
          judul="Pindah tanpa menyimpan?"
          isian={[DRAF_NODE.baca(terpilih.id)?.isi.isian.name || terpilih.name]}
          labelBuang="Buang isian dan pindah"
          onBuang={pindah}
          onBatal={tetap}
        />
      )}

      <ConfirmDialog
        open={akanDihapus !== null}
        kindLabel={akanDihapus ? sebutNode(akanDihapus) : ""}
        name={akanDihapus?.name ?? ""}
        kode={akanDihapus?.kode}
        icon={akanDihapus?.type === "Organization" ? Building2 : DoorOpen}
        busy={menghapus}
        onConfirm={() => void jalankanHapus()}
        onCancel={() => setAkanDihapus(null)}
      />
    </div>
  );
}
