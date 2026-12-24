"use client";

import { AnimatePresence, motion } from "framer-motion";
import { MapPinOff, Unplug, VolumeX, type LucideIcon } from "lucide-react";

interface Props {
  putus: string | null;
  terkunci: boolean;
  catatan: string | null;
}

interface Status {
  pesan: string;
  Ikon: LucideIcon;
}

function statusKini({ putus, terkunci, catatan }: Props): Status | null {
  if (putus) return { pesan: putus, Ikon: Unplug };
  if (terkunci) return { pesan: "Suara panggilan belum menyala. Sentuh layar sekali.", Ikon: VolumeX };
  return catatan ? { pesan: catatan, Ikon: MapPinOff } : null;
}

export function StatusLayar(props: Props) {
  const status = statusKini(props);
  return (
    <div role="status" className="empty:hidden">
      <AnimatePresence>
        {status && (
          <motion.p
            key={status.pesan}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-center gap-[0.5em] rounded-xl bg-amber-300 px-(--j) py-[0.5em] text-(length:--t-isi) font-medium text-amber-950"
          >
            <status.Ikon aria-hidden="true" className="size-[1.2em] shrink-0" />
            {status.pesan}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
