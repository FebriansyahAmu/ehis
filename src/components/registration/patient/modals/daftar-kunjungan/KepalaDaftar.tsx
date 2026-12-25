import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PENJAMIN_CFG } from "../../config";
import { LANGKAH_LABEL } from "./config";
import { PenandaLangkah } from "./PenandaLangkah";
import type { Pendaftaran } from "./useDaftarKunjungan";

function judulDialog({ hasil }: Pendaftaran): string {
  if (!hasil) return "Daftarkan kunjungan";
  return hasil.statusAntrean === "Booked" ? "Booking tersimpan" : "Kunjungan terdaftar";
}

export function KepalaDaftar({ p }: { p: Pendaftaran }) {
  const { patient, spri } = p.konteks;
  const alergi = patient.alergi?.filter(Boolean) ?? [];

  return (
    <DialogHeader className="gap-2 border-b border-slate-100 px-5 pt-5 pb-3 text-left">
      <DialogTitle className="text-base text-slate-900">{judulDialog(p)}</DialogTitle>
      <DialogDescription className="text-xs">
        {patient.name} · <span className="tabular-nums">No. RM {patient.noRM}</span>
        {Number.isFinite(patient.age) && ` · ${patient.age} th`} · {patient.gender === "P" ? "Perempuan" : "Laki-laki"}
      </DialogDescription>
      <div className="flex flex-wrap items-center gap-1.5">
        <BadgeNada tone="slate">
          Jaminan RM: {PENJAMIN_CFG[patient.penjamin.tipe]?.label ?? patient.penjamin.tipe}
        </BadgeNada>
        {alergi.length > 0 && (
          <BadgeNada tone="rose" titik>
            Alergi: {alergi.join(", ")}
          </BadgeNada>
        )}
        {spri?.noReferensi && (
          <BadgeNada tone="emerald">
            SPRI <span className="tabular-nums">{spri.noReferensi}</span>
          </BadgeNada>
        )}
      </div>
      {!p.hasil && (
        <PenandaLangkah
          id={p.b}
          nama="Langkah pendaftaran"
          langkah={p.turunan.langkah}
          label={LANGKAH_LABEL}
          aktifIdx={p.nav.posisi}
          terkunci={p.mengirim}
          onKe={(l) => p.keLangkah(l)}
        />
      )}
    </DialogHeader>
  );
}
