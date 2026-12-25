"use client";

import { useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAksi } from "@/hooks/useAksi";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import type { CloseShiftInput } from "@/lib/api/billing/shift";
import { COUNTER_LIST, formatDuration, formatJam, type KasirShift } from "@/lib/billing/kasirShiftMock";
import { terbilang } from "@/lib/billing/terbilang";
import { sebutDraf, useDrafSejenis } from "@/lib/draf/simpananDraf";
import { DRAF_BAYAR, DRAF_DEPOSIT, DRAF_REFUND, hanyaAngka } from "../pembayaran/isianPembayaran";
import { BandingKas, RingkasanNonTunai } from "./BandingKas";
import { DRAF_TUTUP, hitungKas, periksaTutup, TUTUP_KOSONG } from "./isianTutup";

interface Props {
  terbaru: boolean;
  galatMuat: string | null;
  onMuat: () => void;
  onClose: () => void;
  onTutupShift: (shiftId: string, input: CloseShiftInput) => Promise<void>;
}

const DRAF_UANG = [DRAF_BAYAR, DRAF_REFUND, DRAF_DEPOSIT];
const ID_SALDO = "tutup-saldo";
const ID_CATATAN = "tutup-catatan";

const fokus = (id: string) => document.getElementById(id)?.focus();

export default function TutupShiftModal({ open, shift, ...aksi }: Props & { open: boolean; shift: KasirShift | null }) {
  return open && shift ? <IsiTutupShift key={shift.id} shift={shift} {...aksi} /> : null;
}

function IsiTutupShift({ shift, terbaru, galatMuat, onMuat, onClose, onTutupShift }: Props & { shift: KasirShift }) {
  const { isian, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_TUTUP, shift.id, TUTUP_KOSONG);
  const [selesaiHitung, setSelesaiHitung] = useState(isian.saldo !== "");
  const [diperiksa, setDiperiksa] = useState(false);
  const { memproses, galat: galatTutup, jalankan } = useAksi();
  const pembayaranTertahan = useDrafSejenis(DRAF_UANG);

  const kas = hitungKas(isian, shift);
  const galat = periksaTutup(isian, kas);
  const berselisih = selesaiHitung && !!kas && kas.selisih !== 0;
  const counter = COUNTER_LIST.find((c) => c.id === shift.counter)?.nama ?? shift.counter;

  function mulaiUlang() {
    mulaiDari(TUTUP_KOSONG);
    setSelesaiHitung(false);
    setDiperiksa(false);
  }

  function ubahSaldo(saldo: string) {
    ubah({ saldo });
    if (!saldo) setSelesaiHitung(false);
  }

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (!terbaru || memproses) return;
    setDiperiksa(true);
    setSelesaiHitung(!!kas);
    if (!kas) return fokus(ID_SALDO);
    if (galat.catatan) return fokus(ID_CATATAN);
    const tertutup = await jalankan(() => onTutupShift(shift.id, {
      tutupSaldoAkhir: kas.uangDiLaci,
      tutupCatatan: isian.catatan.trim() || undefined,
    }));
    if (!tertutup) return;
    mulaiDari(TUTUP_KOSONG);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(buka) => !buka && !memproses && onClose()}>
      <DialogContent
        data-accent="amber"
        showCloseButton={!memproses}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          fokus(ID_SALDO);
        }}
        className="gap-0 border-0 p-0 sm:max-w-md"
      >
        <form onSubmit={(e) => void kirim(e)} className="flex max-h-[calc(100dvh-2rem)] min-h-0 flex-col">
          <DialogHeader className="gap-0.5 px-5 pt-5 pr-12 text-left">
            <DialogTitle className="text-sm font-semibold">Tutup shift</DialogTitle>
            <DialogDescription className="text-xs tabular-nums">
              {counter} · {shift.kasirNama} · sejak {formatJam(shift.bukaAt)} ({formatDuration(shift.bukaAt)})
            </DialogDescription>
          </DialogHeader>

          <div className="relative flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
            {pembayaranTertahan.length > 0 && (
              <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-xs/relaxed text-amber-950">
                <span className="font-semibold">Masih ada isian yang belum disimpan: </span>
                {pembayaranTertahan.map(sebutDraf).join("; ")}. Uang yang sudah diterima perlu dicatat dulu sebelum shift ditutup.
              </p>
            )}
            {lanjutan && (
              <LanjutanDraf pada={lanjutan.pada} judulBuang="Mulai dari awal?" isian={[DRAF_TUTUP.nama]} onUlang={mulaiUlang} />
            )}
            {!terbaru && galatMuat && <GalatSederhana judul="Angka shift belum terbaru" pesan={galatMuat} onUlang={onMuat} />}

            <Medan
              id={ID_SALDO}
              label="Uang tunai di laci (Rp)"
              galat={diperiksa ? galat.saldo : undefined}
              ket={kas ? terbilang(kas.uangDiLaci) : "Hitung semuanya, termasuk saldo awal. Angka pembandingnya tampil sesudah Anda selesai mengisi."}
            >
              {(atribut) => (
                <Input
                  {...atribut}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={10}
                  value={isian.saldo}
                  onChange={(e) => ubahSaldo(hanyaAngka(e.target.value))}
                  onBlur={() => setSelesaiHitung(!!kas)}
                  className="h-11 text-right text-lg font-bold tabular-nums md:text-lg"
                />
              )}
            </Medan>

            <BandingKas shift={shift} kas={selesaiHitung ? kas : null} />

            <Medan
              id={ID_CATATAN}
              label={berselisih ? "Penyebab selisih" : "Catatan (opsional)"}
              galat={diperiksa ? galat.catatan : undefined}
            >
              {(atribut) => (
                <Textarea
                  {...atribut}
                  rows={2}
                  maxLength={500}
                  value={isian.catatan}
                  onChange={(e) => ubah({ catatan: e.target.value })}
                  placeholder={berselisih ? "Contoh: salah memberi kembalian" : undefined}
                  className="text-xs md:text-xs"
                />
              )}
            </Medan>

            <RingkasanNonTunai shift={shift} />
            {galatTutup && <GalatSederhana judul="Shift belum tertutup" pesan={galatTutup} />}
          </div>

          <DialogFooter className="px-5 pt-1 pb-5">
            <Button type="button" size="sm" variant="secondary" disabled={memproses} onClick={onClose} className="h-8 text-xs">
              Kembali
            </Button>
            <Button type="submit" size="sm" disabled={memproses || !terbaru} className="h-8 text-xs">
              {memproses ? <Spinner aria-hidden="true" /> : <Lock aria-hidden="true" />}
              {memproses ? "Menutup…" : terbaru || galatMuat ? "Tutup shift" : "Memperbarui angka…"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
