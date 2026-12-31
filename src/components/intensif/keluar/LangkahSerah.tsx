import { useId, useState } from "react";
import { DoorOpen, X } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { lokasiLabel } from "@/components/shared/medical-records/mutasi/mutasiUi";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { batalkanMutasi, type MutasiDTO } from "@/lib/api/mutasi";
import type { Syarat } from "@/lib/intensif/keluar";
import { MAKS_ALASAN_BATAL } from "@/lib/schemas/mutasi";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { KetJawaban } from "../masuk/KetJawaban";
import { DaftarKurang } from "./DaftarKurang";
import { IsianMalam } from "./IsianMalam";
import { useSerahTerima } from "./useSerahTerima";

interface Props {
  kunjunganId: string;
  unit: string;
  pindah: MutasiDTO;
  kurang: readonly Syarat[];
  perluAlasanMalam: boolean;
  onMuatUlang: () => Promise<void>;
}

function ketPenerima(unit: string, { ke: { ruanganNama }, perluJawaban }: MutasiDTO): string {
  if (perluJawaban) return `Petugas ${ruanganNama} mencatat kedatangannya. Bila pasien sudah tiba, bisa juga dicatat di sini.`;
  if (unit === "IGD") return `Kunjungannya masih IGD, jadi perawat ${ruanganNama} belum bisa menerimanya di halaman Rawat Inap. Catat di sini saat pasien tiba.`;
  return `Perawat ${ruanganNama} menerima pasien di halaman Rawat Inap. Bila pasien sudah tiba, bisa juga dicatat di sini.`;
}

export function LangkahSerah({ kunjunganId, unit, pindah, kurang, perluAlasanMalam, onMuatUlang }: Props) {
  const uid = useId();
  const [batalkan, setBatalkan] = useState(false);
  const serah = useSerahTerima({ uid, kunjunganId, perluAlasanMalam, onPindah: onMuatUlang, onMuatUlang });
  const { ke, perluJawaban, jawaban } = pindah;
  const diterima = !perluJawaban || jawaban?.jawaban === "Terima";
  const siap = kurang.length === 0 && diterima;

  return (
    <div className="flex flex-col gap-3 p-4">
      <DaftarKurang judul="Pasien belum bisa dipindahkan" kurang={kurang} />
      {perluJawaban && (jawaban
        ? <KetJawaban jawaban={jawaban} />
        : <p className="text-xs/relaxed text-slate-700">Dokter atau perawat {ke.ruanganNama} menjawab permintaan ini dulu di menu Perawatan Intensif.</p>)}
      {siap && (
        <>
          <p className="text-xs/relaxed text-slate-700">{ketPenerima(unit, pindah)}</p>
          <IsianMalam awalan={uid} serah={serah} />
        </>
      )}
      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">{serah.pesan}</p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="ghost" size="xs" onClick={() => setBatalkan(true)} className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")}>
          <X aria-hidden="true" /> Batalkan pindah
        </Button>
        {siap && (
          <Button type="button" size="xs" aria-disabled={serah.memproses} onClick={() => serah.serahkan(pindah.id)} className={cn(SENTUH, TOMBOL_UTAMA)}>
            {serah.memproses ? <Spinner aria-hidden="true" /> : <DoorOpen aria-hidden="true" />}
            {serah.memproses ? "Mencatat…" : `Pasien sudah di ${ke.ruanganNama}`}
          </Button>
        )}
      </div>
      {batalkan && (
        <DialogAlasan
          judul="Batalkan pindah pasien?"
          deskripsi={`Pesanan ${lokasiLabel(ke)} dilepas. Keputusan obat dan penilaiannya tetap tersimpan.`}
          simpan="Batalkan pindah"
          maks={MAKS_ALASAN_BATAL}
          onKirim={async (alasan) => {
            await batalkanMutasi(kunjunganId, pindah.id, { alasan });
            toast.success("Pindah pasien dibatalkan");
            await onMuatUlang();
          }}
          onTutup={() => setBatalkan(false)}
        />
      )}
    </div>
  );
}
