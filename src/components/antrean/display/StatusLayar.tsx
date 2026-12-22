"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Unplug, VolumeX } from "lucide-react";

export function StatusLayar({ putus, terkunci }: { putus: string | null; terkunci: boolean }) {
  const pesan = putus ?? (terkunci ? "Suara panggilan belum menyala. Sentuh layar sekali." : null);
  const Ikon = putus ? Unplug : VolumeX;
  return (
    <div role="status" className="empty:hidden">
      <AnimatePresence>
        {pesan && (
          <motion.p
            key={pesan}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-center gap-[0.5em] rounded-xl bg-amber-300 px-(--j) py-[0.5em] text-(length:--t-isi) font-medium text-amber-950"
          >
            <Ikon aria-hidden="true" className="size-[1.2em] shrink-0" />
            {pesan}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
