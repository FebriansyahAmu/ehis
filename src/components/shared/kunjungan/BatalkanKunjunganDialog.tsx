import { useCallback, useState, type FormEvent } from "react";
import { TriangleAlert, XCircle } from "lucide-react";
import { PilihAlasan, teksAlasan, type Alasan } from "@/components/shared/alasan/PilihAlasan";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { pesanKirim } from "@/hooks/useKirim";
import { useMuat } from "@/hooks/useMuat";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import { cancelKunjungan, getCancelEligibility } from "@/lib/api/kunjungan";
import { nomorSepTerbit } from "@/lib/kunjungan/belumSelesai";
import type { KunjunganListItemDTO } from "@/lib/schemas/kunjungan";
import { localYmd } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { PenahanBatal } from "./PenahanBatal";
import { teksPembatalan } from "./teksPembatalan";

const PESAN = "rounded-xl p-3 text-xs/relaxed";

export type KunjunganDibatalkan = Pick<KunjunganListItemDTO, "id" | "version" | "unit" | "poli" | "waktuKunjungan" | "noKunjungan"> & {
  pasien: Pick<KunjunganListItemDTO["pasien"], "nama">;
  sep: Pick<NonNullable<KunjunganListItemDTO["sep"]>, "noSep" | "status"> | null;
};

interface Props {
  kunjungan: KunjunganDibatalkan;
  open: boolean;
  onTutup: () => void;
  onBerubah: () => void;
}

export function BatalkanKunjunganDialog({ kunjungan, open, onTutup, onBerubah }: Props) {
  const teks = teksPembatalan(kunjungan);
  const [alasan, setAlasan] = useState<Alasan>({ pilihan: teks.alasan[0], catatan: "" });
  const [berjalan, setBerjalan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const { id, pasien, poli, noKunjungan } = kunjungan;
  const noSep = nomorSepTerbit(kunjungan);
  const ambil = useCallback((signal: AbortSignal) => getCancelEligibility(id, signal), [id]);
  const { data: kelayakan, memuat: memeriksa, muat: periksa } = useMuat(ambil);
  const ditahan = kelayakan !== null && !kelayakan.cancelable;
  const sibuk = berjalan || memeriksa;

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (sibuk || ditahan) return;
    setBerjalan(true);
    setGalat(null);
    try {
      await cancelKunjungan(id, { alasan: teksAlasan(alasan), expectedVersion: kunjungan.version });
      toast.success("Kunjungan dibatalkan", pasien.nama);
      onTutup();
    } catch (gagal) {
      setGalat(pesanKirim(gagal));
      void periksa();
    } finally {
      setBerjalan(false);
      onBerubah();
    }
  }

  return (
    <Dialog open={open} onOpenChange={(buka) => !buka && !berjalan && onTutup()}>
      <DialogContent
        data-accent="rose"
        showCloseButton={!berjalan}
        className="gap-0 border-0 p-0 text-foreground sm:max-w-md"
      >
        <form onSubmit={kirim}>
          <DialogHeader className="gap-0.5 px-5 pt-5 pr-12 text-left">
            <DialogTitle className="text-sm font-semibold">
              {ditahan ? `Kunjungan ${pasien.nama} tidak bisa dibatalkan` : `Batalkan kunjungan ${pasien.nama}?`}
            </DialogTitle>
            <DialogDescription className="text-xs tabular-nums">
              {[poli ?? teks.layanan, teksTanggal(localYmd(kunjungan.waktuKunjungan)), noKunjungan].join(" · ")}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 px-5 py-4">
            {ditahan ? (
              <PenahanBatal {...kelayakan} />
            ) : (
              <>
                <p className={`${PESAN} bg-slate-50 text-muted-foreground`}>{teks.akibat}</p>
                {noSep && (
                  <p className={`${PESAN} flex gap-2 bg-amber-50 text-amber-900`}>
                    <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                    <span className="min-w-0 wrap-anywhere">
                      SEP {noSep} tidak ikut terhapus di BPJS. Hapus SEP itu di V-Claim juga.
                    </span>
                  </p>
                )}
                <PilihAlasan
                  daftar={teks.alasan}
                  nilai={alasan}
                  onUbah={setAlasan}
                  contoh="Contoh: sudah dihubungi, berobat di tempat lain"
                  tercatatDi="Tercatat di kunjungan"
                />
                {galat && (
                  <p role="alert" className={`${PESAN} bg-rose-50 text-rose-900`}>
                    {galat}
                  </p>
                )}
              </>
            )}
          </div>

          <DialogFooter className="px-5 pb-5">
            <Button
              type="button"
              autoFocus
              size="sm"
              variant="secondary"
              aria-disabled={berjalan}
              className="h-8 text-xs aria-disabled:opacity-50"
              onClick={() => !berjalan && onTutup()}
            >
              Kembali
            </Button>
            {!ditahan && (
              <Button
                type="submit"
                size="sm"
                aria-disabled={sibuk}
                className="h-8 bg-rose-600 text-xs text-white hover:bg-rose-700 aria-disabled:cursor-wait aria-disabled:opacity-60"
              >
                {sibuk ? <Spinner role={undefined} aria-hidden="true" /> : <XCircle aria-hidden="true" />}
                {berjalan ? "Membatalkan…" : "Batalkan kunjungan"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
