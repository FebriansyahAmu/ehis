import { useCallback, useId, useState } from "react";
import { IdCard, RotateCw } from "lucide-react";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useMuat } from "@/hooks/useMuat";
import { ApiError } from "@/lib/api/client";
import { getPegawai, updatePegawai, type PegawaiDTO } from "@/lib/api/pegawai";
import { dariPegawai, perubahanPegawai } from "@/lib/pengguna/isianPegawai";
import { toast } from "@/lib/ui/toastStore";
import { FormPegawai } from "./FormPegawai";
import { useFormPegawai } from "./useFormPegawai";

export function DialogPegawai({ pegawaiId, nama, buka, onBuka, onTersimpan }: {
  pegawaiId: string;
  nama: string;
  buka: boolean;
  onBuka: (buka: boolean) => void;
  onTersimpan: (pegawai: PegawaiDTO) => void;
}) {
  const id = useId();
  const [basi, setBasi] = useState(false);
  const { dasar, isian, berubah, galat, pesan, memproses, mulai, ubah, kirim } = useFormPegawai(id, false);

  const ambil = useCallback(
    async (signal: AbortSignal) => {
      const terbaru = await getPegawai(pegawaiId, signal);
      if (!signal.aborted) {
        mulai(dariPegawai(terbaru));
        setBasi(false);
      }
      return terbaru;
    },
    [pegawaiId, mulai],
  );
  const { data: pegawai, galat: galatMuat, muat } = useMuat<PegawaiDTO>(ambil);

  async function simpan() {
    const perubahan = pegawai && perubahanPegawai(dasar, isian, pegawai.version);
    if (perubahan) {
      const baru = await updatePegawai(pegawaiId, perubahan);
      toast.success("Data pegawai diperbarui", baru.namaTampil);
      onTersimpan(baru);
    }
    onBuka(false);
  }

  return (
    <KerangkaDialog
      buka={buka}
      onBuka={onBuka}
      ikon={IdCard}
      judul="Ubah data pegawai"
      deskripsi={nama}
      simpan="Simpan"
      siap={pegawai !== null}
      memproses={memproses}
      galat={pesan}
      belumDisimpan={berubah ? ["Perubahan data pegawai"] : []}
      onSimpan={() => void kirim(simpan, (e) => setBasi(e instanceof ApiError && e.code === "CONFLICT_VERSION"))}
      tombolLain={
        basi && (
          <Button type="button" variant="outline" size="xs" onClick={() => void muat()} className={SENTUH}>
            <RotateCw aria-hidden="true" />
            Muat data terbaru
          </Button>
        )
      }
    >
      {galatMuat && <GalatSederhana judul="Data pegawai belum bisa dimuat" pesan={galatMuat} onUlang={() => void muat()} className="mb-3" />}
      {pegawai && <FormPegawai id={id} isian={isian} galat={galat} ubah={ubah} nikTersimpan={pegawai.nikMasked} />}
      {!pegawai && !galatMuat && <KerangkaDaftar baris={4} tinggi="h-32" />}
    </KerangkaDialog>
  );
}
