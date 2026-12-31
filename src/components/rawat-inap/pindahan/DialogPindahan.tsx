import { useCallback, useId, type ReactNode } from "react";
import { ArrowRightFromLine } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { DaftarKurang } from "@/components/intensif/keluar/DaftarKurang";
import { IsianMalam } from "@/components/intensif/keluar/IsianMalam";
import { PenilaianTerakhir } from "@/components/intensif/keluar/PenilaianTerakhir";
import { RingkasTerapi } from "@/components/intensif/keluar/RingkasTerapi";
import { useSerahTerima } from "@/components/intensif/keluar/useSerahTerima";
import { ketIdentitas } from "@/components/intensif/papan/identitas";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { IsiLembar } from "@/components/shared/medical-records/mutasi/IsiLembar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { getKeluarIntensif } from "@/lib/api/intensif/keluar";
import { kekurangan } from "@/lib/intensif/keluar";
import type { KeluarIntensifDTO, PindahanDTO } from "@/lib/schemas/intensif/keluar";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

function Bagian({ judul, ket, children }: { judul: string; ket?: string; children: ReactNode }) {
  const id = useId();
  return (
    <Card className={cn(KARTU, "min-w-0 p-4")}>
      <section aria-labelledby={id}>
        <h3 id={id} className="text-[13px] font-semibold text-slate-900">{judul}</h3>
        {ket && <p className="text-[11px]/relaxed text-slate-600 tabular-nums">{ket}</p>}
        <div className="mt-2">{children}</div>
      </section>
    </Card>
  );
}

function Ringkasan({ state: { penilaian, mutasi: { pending }, diputuskan, ...terapi } }: { state: KeluarIntensifDTO }) {
  return (
    <div className="grid min-w-0 items-start gap-4 @3xl:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        {penilaian ? <PenilaianTerakhir penilaian={penilaian} /> : <Catatan>Kriteria keluar tidak dinilai.</Catatan>}
        <Bagian judul="Obat, infus, dan alat" ket={diputuskan ? `Diputuskan ${diputuskan.oleh}, ${waktuSingkat(diputuskan.pada)}` : undefined}>
          <RingkasTerapi terapi={terapi} />
          {diputuskan?.catatan && <Catatan className="mt-2">{diputuskan.catatan}</Catatan>}
        </Bagian>
      </div>
      {pending?.lembarTransfer && <Bagian judul="Lembar transfer" ket={pending.lembarDiisiOleh ? `Diisi ${pending.lembarDiisiOleh}` : undefined}><IsiLembar lembar={pending.lembarTransfer} /></Bagian>}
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
