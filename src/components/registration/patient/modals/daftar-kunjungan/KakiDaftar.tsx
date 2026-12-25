import { ArrowLeft, ArrowRight, CalendarPlus } from "lucide-react";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { Pendaftaran } from "./useDaftarKunjungan";

function labelKirim({ mengirim, turunan: { adaSep, booking } }: Pendaftaran): string {
  if (mengirim) return "Mendaftarkan…";
  if (adaSep) return "Daftarkan & terbitkan SEP";
  return booking ? "Simpan booking" : "Daftarkan kunjungan";
}

function Keterangan({ p }: { p: Pendaftaran }) {
  if (p.jumlahGalat > 0) return <span className="font-medium text-rose-700">{p.jumlahGalat} isian perlu diperbaiki</span>;
  if (p.nav.kini === "periksa") return "Periksa sekali lagi. Data dikirim ke server saat ditekan.";
  return `Langkah ${p.nav.posisi + 1} dari ${p.turunan.langkah.length}`;
}

export function KakiDaftar({ p }: { p: Pendaftaran }) {
  const pertama = p.nav.posisi === 0;

  return (
    <DialogFooter className="flex-row flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3 sm:justify-between">
      <p className="min-w-0 flex-1 text-[11px] text-muted-foreground">
        <Keterangan p={p} />
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={pertama ? p.batal : p.kembali}
          disabled={p.mengirim}
          className={SENTUH}
        >
          {!pertama && <ArrowLeft aria-hidden="true" />}
          {pertama ? "Batal" : "Kembali"}
        </Button>
        {p.nav.kini === "periksa" ? (
          <Button type="button" size="xs" onClick={() => void p.kirim()} disabled={p.mengirim} className={SENTUH}>
            {p.mengirim ? <Spinner /> : <CalendarPlus aria-hidden="true" />}
            {labelKirim(p)}
          </Button>
        ) : (
          <Button type="button" size="xs" onClick={p.lanjut} className={SENTUH}>
            Lanjut
            <ArrowRight aria-hidden="true" />
          </Button>
        )}
      </div>
    </DialogFooter>
  );
}
