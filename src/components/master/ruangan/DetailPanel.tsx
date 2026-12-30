import { motion } from "framer-motion";
import { MousePointer2 } from "lucide-react";
import LocationForm from "./forms/LocationForm";
import OrganizationForm from "./forms/OrganizationForm";
import type { AksiNode } from "./forms/useFormNode";
import { getChildren, getNodeById, type AnyNode } from "./ruanganShared";

export default function DetailPanel({ selected, nodes, aksi }: { selected: AnyNode | null; nodes: AnyNode[]; aksi: AksiNode }) {
  return (
    <section aria-label="Rincian" className="relative flex-1 overflow-y-auto rounded-2xl border border-slate-200 bg-white px-5 py-5 shadow-sm">
      {selected ? (
        <motion.div
          key={`${selected.id}:${selected.version ?? "draft"}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          {selected.type === "Organization" ? (
            <OrganizationForm node={selected} nodes={nodes} childCount={getChildren(nodes, selected.id).length} aksi={aksi} />
          ) : (
            <LocationForm node={selected} parentName={getNodeById(nodes, selected.parentId)?.name ?? "—"} nodes={nodes} aksi={aksi} />
          )}
        </motion.div>
      ) : (
        <BelumDipilih />
      )}
    </section>
  );
}

function BelumDipilih() {
  return (
    <div className="flex min-h-[500px] flex-col items-center justify-center gap-3 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 ring-4 ring-teal-100">
        <MousePointer2 aria-hidden="true" size={22} className="text-teal-600" />
      </span>
      <div className="max-w-xs">
        <p className="text-sm font-bold text-slate-800">Belum ada yang dipilih</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
          Pilih RS Induk, unit, atau ruangan untuk melihat dan mengubah rinciannya. Bed diatur di dalam ruangannya.
        </p>
      </div>
    </div>
  );
}
