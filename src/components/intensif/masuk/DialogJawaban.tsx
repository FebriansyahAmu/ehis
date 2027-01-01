import { useCallback, useId, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { useMuat } from "@/hooks/useMuat";
import { galatMedan } from "@/lib/api/galatMedan";
import { catatTibaIntensif, getPermintaanIntensif, jawabPermintaanIntensif } from "@/lib/api/intensif/permintaan";
import { kirimPasti, perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import { HASIL_JAWABAN, type Jawaban } from "@/lib/intensif/jawaban";
import type { MenungguIntensifDTO } from "@/lib/schemas/intensif/papan";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { ketIdentitas } from "../papan/identitas";
import { BagianKriteria } from "./BagianKriteria";
import { isiJawaban, JAWABAN_KOSONG, periksaIsian, turunkanJawaban, type IsianJawaban } from "./isianJawaban";
import { KetPermintaan } from "./KetPermintaan";
import { PanelJawaban } from "./PanelJawaban";

const TOMBOL: Record<Jawaban, string> = { Terima: "Terima pasien", Tunda: "Tunda permintaan", Tolak: "Tolak permintaan" };

export function DialogJawaban({ pasien, onTutup, onBerubah }: { pasien: MenungguIntensifDTO; onTutup: () => void; onBerubah: () => Promise<void> }) {
  const { kunjunganId, nama, ruanganNama } = pasien;
  const uid = useId();
  const [isian, setIsian] = useState<IsianJawaban>(JAWABAN_KOSONG);
  const { data: state, galat: galatMuat, muat } = useMuat(useCallback((signal: AbortSignal) => getPermintaanIntensif(kunjunganId, signal), [kunjunganId]));
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid, pesanKirim);
  const turunan = state && turunkanJawaban(isian, state);

  function ubah(patch: Partial<IsianJawaban>) {
    setIsian((lama) => ({ ...lama, ...patch }));
    lupakanGalat("dokter" in patch ? { dokterPegawaiId: null } : patch);
  }

  async function catatTiba(mutasiId: string | null) {
    try {
      await catatTibaIntensif(kunjunganId, mutasiId);
      toast.success(`${nama} masuk ${ruanganNama}`);
    } catch (e) {
      toast.error(`${nama} sudah diterima, tetapi kedatangannya belum tercatat`, `${pesanKirim(e)} Tekan Pasien tiba di papan.`);
    }
  }

  function simpan() {
    if (!state || !turunan) return;
    void kirim(periksaIsian(isian, state), async () => {
      const { jawaban } = isian;
      if (!jawaban) return;
      const isi = isiJawaban(isian, state, jawaban);
      await kirimPasti(`jawab-intensif:${kunjunganId}`, isi, (kiriman, id) => jawabPermintaanIntensif(kunjunganId, kiriman, id));
      if (turunan.sudahTiba) await catatTiba(isi.mutasiId);
      else toast.success(`${nama} ${HASIL_JAWABAN[jawaban].toLowerCase()}`, jawaban === "Terima" ? "Menunggu pasien tiba di ruangan" : "Petugas pengirim melihat alasannya");
      onTutup();
      await onBerubah();
    }, (e) => {
      if (!perluMuatUlang(e) && !galatMedan(e).bedId) return;
      void muat();
      void onBerubah();
    });
  }

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={ClipboardCheck}
      judul={`${nama}, minta masuk ${ruanganNama}`}
      deskripsi={ketIdentitas(pasien)}
      simpan={isian.jawaban ? TOMBOL[isian.jawaban] : "Simpan jawaban"}
      bahaya={isian.jawaban === "Tolak"}
      siap={state !== null}
      memproses={memproses}
      galat={pesan}
      belumDisimpan={isian === JAWABAN_KOSONG ? [] : ["Jawaban permintaan masuk"]}
      onSimpan={simpan}
      className="sm:max-w-4xl"
    >
      {galatMuat && <GalatSederhana judul="Permintaan ini tidak bisa dibuka" pesan={galatMuat} onUlang={() => void muat()} />}
      {!state && !galatMuat && <Skeleton aria-label="Memuat permintaan" className="h-96 rounded-xl bg-white" />}
      {state && turunan && (
        <div className="grid min-w-0 items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="flex min-w-0 flex-col gap-4">
            {pasien.kembaliJam !== null && (
              <Catatan nada="amber">Pasien baru {pasien.kembaliJam} jam keluar dari ruangan intensif. Periksa penyebab perburukannya, dan tulis di CPPT.</Catatan>
            )}
            {state.jawaban && (
              <Catatan nada={state.jawaban.jawaban === "Terima" ? "netral" : "amber"}>
                {HASIL_JAWABAN[state.jawaban.jawaban]} {waktuSingkat(state.jawaban.dijawabAt)} oleh {state.jawaban.penilai}{state.jawaban.alasan && `: ${state.jawaban.alasan}`}
              </Catatan>
            )}
            <KetPermintaan permintaan={state.permintaan} resusitasi={state.resusitasi} rekamPengirim={state.rekamPengirim} />
            <BagianKriteria state={state} isian={isian} turunan={turunan} onUbah={ubah} />
          </div>
          <PanelJawaban awalan={uid} state={state} isian={isian} turunan={turunan} galat={galat} onUbah={ubah} onMuatUlang={muat} />
        </div>
      )}
    </KerangkaDialog>
  );
}
