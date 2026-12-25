import { useRef } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { PesanGagalKirim, PesanSepDitolak } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/PesanKirim";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { cn } from "@/lib/ui/utils";
import { LANGKAH_LABEL } from "./config";
import { HasilDaftar } from "./HasilDaftar";
import { DRAF_DAFTAR, JUDUL_BUANG_DAFTAR } from "./isianDaftar";
import { IsiLangkah } from "./IsiLangkah";
import { RingkasanDaftar } from "./RingkasanDaftar";
import type { Pendaftaran } from "./useDaftarKunjungan";
import { ringkasDaftar } from "./validasiDaftar";

const GESER: Variants = {
  masuk: (arah: number) => ({ opacity: 0, x: arah * 24 }),
  tampil: { opacity: 1, x: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
  keluar: (arah: number) => ({ opacity: 0, x: arah * -16, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }),
};

function Pemberitahuan({ p }: { p: Pendaftaran }) {
  return (
    <>
      {p.dilanjutkanDari !== null && (
        <LanjutanDraf
          pada={p.dilanjutkanDari}
          judulBuang={JUDUL_BUANG_DAFTAR}
          isian={[DRAF_DAFTAR.nama]}
          onUlang={p.mulaiUlang}
          className="mb-3"
        />
      )}
      {p.tolak && (
        <PesanSepDitolak
          tolak={p.tolak}
          sibuk={p.mengirim}
          labelTanpaSep="Daftarkan tanpa SEP"
          onTanpaSep={() => void p.kirim(true)}
          onPerbaiki={p.lupakanTolak}
        >
          &ldquo;Daftarkan tanpa SEP&rdquo; tetap membuat kunjungan; SEP diterbitkan nanti.
        </PesanSepDitolak>
      )}
      {p.galat && (
        <PesanGagalKirim
          judul="Gagal mendaftarkan"
          pesan={p.galat}
          sibuk={p.mengirim}
          onUlang={p.isDb ? () => void p.kirim() : undefined}
        />
      )}
    </>
  );
}

function JudulLangkah({ p }: { p: Pendaftaran }) {
  const { kini, posisi, judulRef } = p.nav;

  return (
    <h3
      ref={judulRef}
      tabIndex={-1}
      className={cn("mb-3 text-sm font-semibold text-slate-900 outline-none", p.hasil && "sr-only")}
    >
      <motion.span
        key={p.hasil ? "hasil" : kini}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, delay: 0.12 }}
      >
        {p.hasil ? "Hasil pendaftaran" : LANGKAH_LABEL[kini]}
        {!p.hasil && (
          <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
            · langkah {posisi + 1} dari {p.turunan.langkah.length}
          </span>
        )}
      </motion.span>
    </h3>
  );
}

export function BadanDaftar({
  p, onLengkapi, onCetak, onSelesai,
}: {
  p: Pendaftaran;
  onLengkapi?: () => void;
  onCetak: () => void;
  onSelesai: () => void;
}) {
  const gulirRef = useRef<HTMLDivElement>(null);
  const { arah, kini, posisi } = p.nav;
  const dilewati = p.turunan.langkah.slice(0, posisi);

  return (
    <div
      ref={gulirRef}
      className="@container relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-slate-50/60"
    >
      <div className={cn("grid items-start gap-4 px-5 py-4", !p.hasil && "@4xl:grid-cols-[minmax(0,1fr)_16rem]")}>
        <div className="@container min-w-0">
          <JudulLangkah p={p} />
          <AnimatePresence
            mode="wait"
            initial={false}
            custom={arah}
            onExitComplete={() => gulirRef.current?.scrollTo({ top: 0 })}
          >
            <motion.div
              key={p.hasil ? "hasil" : kini}
              custom={arah}
              variants={GESER}
              initial="masuk"
              animate="tampil"
              exit="keluar"
            >
              {p.hasil ? (
                <HasilDaftar hasil={p.hasil} dokter={p.isian.form.dpjpNama} onCetak={onCetak} onSelesai={onSelesai} />
              ) : (
                <>
                  <Pemberitahuan p={p} />
                  <IsiLangkah p={p} onLengkapi={onLengkapi} />
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {!p.hasil && (
          <aside aria-label="Ringkasan pendaftaran" className="hidden @4xl:sticky @4xl:top-0 @4xl:block">
            <RingkasanDaftar
              baris={ringkasDaftar({ ...p.isian, ...p.turunan })}
              bisaKe={(l) => dilewati.includes(l) && !p.mengirim}
              onKe={(l) => p.keLangkah(l)}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
