"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogIsian } from "@/components/shared/DialogIsian";
import type { Kirim } from "@/hooks/useKirim";
import { ubahJadwalDokter } from "@/lib/api/master/jadwalDokter";
import { terbaru } from "@/lib/core/daftar";
import { bentrokSendiri, isianDari, sesiKosong, terapkanIsian } from "@/lib/master/jadwalDokter/isianSesi";
import type { JadwalDokterDTO, JadwalSlotDTO } from "@/lib/schemas/master/jadwalDokter";
import { toast } from "@/lib/ui/toastStore";
import { IsianSesi } from "./IsianSesi";
import { PeringatanBentrok } from "./PeringatanBentrok";
import { useIsianSesi } from "./useIsianSesi";

export function SesiDialog({
  buka,
  onBuka,
  jadwal,
  slot,
  hari,
  semua,
  kirim,
  onHapus,
}: {
  buka: boolean;
  onBuka: (buka: boolean) => void;
  jadwal: JadwalDokterDTO;
  slot?: JadwalSlotDTO;
  hari?: number;
  semua: readonly JadwalDokterDTO[];
  kirim: Kirim<JadwalDokterDTO[]>;
  onHapus: () => void;
}) {
  const form = useIsianSesi(slot ? isianDari(slot) : sesiKosong(hari ? [hari] : []));
  const { isian } = form;

  function simpan() {
    if (!form.periksa()) return null;
    const bentrok = bentrokSendiri(terapkanIsian(jadwal.slots, isian, slot));
    if (bentrok) return Promise.resolve(bentrok);
    return kirim(async (kini) => {
      const { slots, version } = terbaru(kini, jadwal);
      await ubahJadwalDokter(jadwal.id, { expectedVersion: version, slots: terapkanIsian(slots, isian, slot) });
      toast.success(slot ? "Sesi praktik diperbarui" : "Sesi praktik ditambahkan", jadwal.dokter.nama);
    });
  }

  return (
    <DialogIsian
      buka={buka}
      onBuka={onBuka}
      judul={slot ? "Ubah sesi praktik" : "Tambah sesi praktik"}
      deskripsi={`${jadwal.dokter.nama}, ${jadwal.poli.nama}`}
      simpan={slot ? "Simpan" : "Tambah sesi"}
      onSimpan={simpan}
      tombolLain={
        slot && (
          <Button type="button" variant="ghost" size="xs" onClick={onHapus} className="text-rose-700 hover:bg-rose-50">
            <Trash2 aria-hidden="true" />
            Hapus sesi
          </Button>
        )
      }
    >
      <IsianSesi form={form} banyakHari={!slot} />
      <PeringatanBentrok semua={semua} dokterId={jadwal.dokter.id} jadwalId={jadwal.id} isian={isian} />
    </DialogIsian>
  );
}
