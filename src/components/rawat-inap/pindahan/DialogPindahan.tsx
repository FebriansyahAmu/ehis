import { useCallback, useId } from "react";
import { ArrowRightFromLine } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { DaftarKurang } from "@/components/intensif/keluar/DaftarKurang";
import { IsianMalam } from "@/components/intensif/keluar/IsianMalam";
import { PenilaianTerakhir } from "@/components/intensif/keluar/PenilaianTerakhir";
import { RingkasTerapi } from "@/components/intensif/keluar/RingkasTerapi";
import { useSerahTerima } from "@/components/intensif/keluar/useSerahTerima";
import { ketIdentitas } from "@/components/intensif/papan/identitas";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { KetResusitasi } from "@/components/shared/medical-records/batasTerapi/LencanaResusitasi";
import { IsiLembar } from "@/components/shared/medical-records/mutasi/IsiLembar";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { getKeluarIntensif } from "@/lib/api/intensif/keluar";
import { kekurangan } from "@/lib/intensif/keluar";
import type { KeluarIntensifDTO, PindahanDTO } from "@/lib/schemas/intensif/keluar";
import { waktuSingkat } from "@/lib/time/localTime";

function Ringkasan({ state: { penilaian, resusitasi, mutasi: { pending }, diputuskan, ...terapi } }: { state: KeluarIntensifDTO }) {
  return (
    <div className="grid min-w-0 items-start gap-4 @3xl:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        {resusitasi && <BagianKartu judul="Bila jantung atau napas berhenti"><KetResusitasi resusitasi={resusitasi} /></BagianKartu>}
        {penilaian ? <PenilaianTerakhir penilaian={penilaian} /> : <Catatan>Kriteria keluar tidak dinilai.</Catatan>}
        <BagianKartu judul="Obat, infus, dan alat" ket={diputuskan ? `Diputuskan ${diputuskan.oleh}, ${waktuSingkat(diputuskan.pada)}` : undefined}>
          <RingkasTerapi terapi={terapi} />
          {diputuskan?.catatan && <Catatan className="mt-2">{diputuskan.catatan}</Catatan>}
        </BagianKartu>
      </div>
      {pending?.lembarTransfer && <BagianKartu judul="Lembar transfer" ket={pending.lembarDiisiOleh ? `Diisi ${pending.lembarDiisiOleh}` : undefined}><IsiLembar lembar={pending.lembarTransfer} /></BagianKartu>}
    </div>
  );
}

export function DialogPindahan({ pindahan, onTutup, onBerubah }: { pindahan: PindahanDTO; onTutup: () => void; onBerubah: () => Promise<void> }) {
  const { kunjunganId, mutasiId, nama, dari, ke, bedKode } = pindahan;
  const uid = useId();
  const { data: state, galat, muat } = useMuat(useCallback((signal: AbortSignal) => getKeluarIntensif(kunjunganId, signal), [kunjunganId]));
  const serah = useSerahTerima({
    uid,
    kunjunganId,
    perluAlasanMalam: state?.perluAlasanMalam ?? false,
    onPindah: async () => {
      onTutup();
      await onBerubah();
    },
    onMuatUlang: muat,
  });
  const menunggu = state?.mutasi.pending?.id === mutasiId;
  const kurang = state ? kekurangan(state.syarat) : [];

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => {
        if (buka) return;
        onTutup();
        if (state && !menunggu) void onBerubah();
      }}
      ikon={ArrowRightFromLine}
      judul={`${nama}, pindahan dari ${dari}`}
      deskripsi={`${ketIdentitas(pindahan)}. Ke ${ke}${bedKode ? `, bed ${bedKode}` : ""}`}
      simpan="Terima pasien"
      siap={menunggu && kurang.length === 0}
      memproses={serah.memproses}
      galat={serah.pesan}
      belumDisimpan={serah.alasanMalam.trim() ? ["Alasan pindah malam"] : []}
      onSimpan={() => serah.serahkan(mutasiId)}
      className="sm:max-w-4xl"
    >
      {galat && <GalatSederhana judul="Ringkasan pasien ini tidak bisa dibuka" pesan={galat} onUlang={() => void muat()} />}
      {!state && !galat && <Skeleton aria-label="Memuat ringkasan pasien" className="h-80 rounded-xl bg-white" />}
      {state && !menunggu && <Catatan nada="amber">Pasien ini sudah dipindahkan atau pindahnya dibatalkan. Tutup untuk memperbarui daftar.</Catatan>}
      {state && menunggu && (
        <div className="flex min-w-0 flex-col gap-4">
          <DaftarKurang judul={`Belum bisa diterima. Petugas ${dari} melengkapi ini dulu`} kurang={kurang} />
          {kurang.length === 0 && <IsianMalam awalan={uid} serah={serah} />}
          <Ringkasan state={state} />
        </div>
      )}
    </KerangkaDialog>
  );
}
