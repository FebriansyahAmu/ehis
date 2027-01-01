import { useId, useState } from "react";
import { Trash2 } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { Catatan, DialogKonfirmasi, TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { useMuat } from "@/hooks/useMuat";
import { getKebijakanBatasTerapi, hapusKebijakanBatasTerapi, simpanKebijakanBatasTerapi } from "@/lib/api/master/kebijakanBatasTerapi";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { KebijakanBatasTerapiInput, MAKS_KRITERIA, MAKS_SK, type KebijakanBatasTerapiDTO } from "@/lib/schemas/master/kebijakanBatasTerapi";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";

const KOSONG: KebijakanBatasTerapiInput = { nomorSk: "", tanggalSk: "", kriteria: "" };

interface Muatan {
  kebijakan: KebijakanBatasTerapiDTO | null;
}

const ambil = async (signal: AbortSignal): Promise<Muatan> => ({ kebijakan: await getKebijakanBatasTerapi(signal) });

export default function KebijakanBatasTerapiSection() {
  const { data, galat, muat, ganti } = useMuat(ambil);
  return (
    <div data-accent="emerald" className="max-w-xl space-y-4 p-5">
      <p className="text-xs/relaxed text-slate-600">
        Permenkes 37 Tahun 2014 mewajibkan Direktur menetapkan kriteria pasien yang terapinya boleh dihentikan atau tidak dimulai. Selama
        SK-nya belum diisi, dokter hanya bisa menetapkan status resusitasi, belum bisa membatasi terapi lain.
      </p>
      <GalatMuatan sebutan="Kebijakan batas terapi" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && <Skeleton className="h-64 rounded-xl" />}
      {data && <Isian key={JSON.stringify(data.kebijakan)} kebijakan={data.kebijakan} onBerubah={(kebijakan) => void ganti({ kebijakan })} />}
    </div>
  );
}

function Isian({ kebijakan, onBerubah }: Muatan & { onBerubah: (kebijakan: KebijakanBatasTerapiDTO | null) => void }) {
  const uid = useId();
  const bisaUbah = useCan()("master.konfigurasi", "update");
  const [isi, setIsi] = useState(kebijakan ?? KOSONG);
  const [tanyaHapus, setTanyaHapus] = useState(false);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid);
  const berubah = !samaIsi(isi, kebijakan ?? KOSONG);

  function ubah(patch: Partial<KebijakanBatasTerapiInput>) {
    setIsi((lama) => ({ ...lama, ...patch }));
    lupakanGalat(patch);
  }

  const simpan = () => kirim(galatIsian(KebijakanBatasTerapiInput.safeParse(isi)), async () => {
    const tersimpan = await simpanKebijakanBatasTerapi(isi);
    toast.success("Kebijakan batas terapi tersimpan", "Dokter bisa membatasi terapi mulai sekarang");
    onBerubah(tersimpan);
  });

  const hapus = () => kirim({}, async () => {
    await hapusKebijakanBatasTerapi();
    toast.success("Kebijakan batas terapi dihapus", "Keputusan yang sudah dibuat dokter tidak berubah");
    onBerubah(null);
  });

  return (
    <form
      noValidate
      aria-label="Kebijakan batas terapi"
      onSubmit={(e) => {
        e.preventDefault();
        void simpan();
      }}
    >
      <fieldset disabled={!bisaUbah} className="flex min-w-0 flex-col gap-4">
        <legend className="sr-only">Keputusan Direktur</legend>
        {!bisaUbah && <Catatan>Akun Anda hanya bisa melihat kebijakan ini.</Catatan>}
        <div className="grid gap-3 sm:grid-cols-2">
          <BagianMedan awalan={uid} medan="nomorSk">
            <Medan id={`${uid}-sk`} label="Nomor SK Direktur" galat={galat.nomorSk}>
              {(atribut) => <Input {...atribut} autoComplete="off" maxLength={MAKS_SK} value={isi.nomorSk} onChange={(e) => ubah({ nomorSk: e.target.value })} className="h-8 md:text-xs" />}
            </Medan>
          </BagianMedan>
          <BagianMedan awalan={uid} medan="tanggalSk">
            <Medan id={`${uid}-tanggal`} label="Tanggal SK" galat={galat.tanggalSk}>
              {(atribut) => (
                <PilihTanggal
                  id={`${uid}-tanggal`}
                  value={isi.tanggalSk}
                  onChange={(tanggalSk) => ubah({ tanggalSk })}
                  hariIni={localYmd(new Date())}
                  invalid={!!galat.tanggalSk}
                  describedBy={atribut["aria-describedby"]}
                  className="w-full"
                />
              )}
            </Medan>
          </BagianMedan>
        </div>
        <BagianMedan awalan={uid} medan="kriteria">
          <Medan id={`${uid}-kriteria`} label="Kriteria pasien" galat={galat.kriteria} ket="Ditampilkan ke dokter saat membatasi terapi. Salin dari lampiran SK">
            {(atribut) => <Textarea {...atribut} rows={6} maxLength={MAKS_KRITERIA} value={isi.kriteria} onChange={(e) => ubah({ kriteria: e.target.value })} className="min-h-32 md:text-xs" />}
          </Medan>
        </BagianMedan>
        {bisaUbah && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <p role="alert" className="mr-auto text-xs text-rose-700 empty:hidden">{pesan}</p>
            {kebijakan && (
              <Button type="button" variant="ghost" size="xs" aria-disabled={memproses} onClick={() => setTanyaHapus(true)} className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")}>
                <Trash2 aria-hidden="true" /> Hapus
              </Button>
            )}
            <Button type="submit" size="xs" disabled={!berubah} aria-disabled={memproses} className={cn(SENTUH, TOMBOL_UTAMA)}>
              {memproses && <Spinner aria-hidden="true" />} Simpan kebijakan
            </Button>
          </div>
        )}
      </fieldset>
      <DialogKonfirmasi
        open={tanyaHapus}
        onOpenChange={setTanyaHapus}
        judul="Hapus kebijakan batas terapi?"
        deskripsi="Dokter tidak bisa lagi membatasi terapi sampai SK yang baru diisi. Keputusan yang sudah tersimpan tetap berlaku."
        aksi="Hapus kebijakan"
        bahaya
        onSetuju={() => void hapus()}
      />
    </form>
  );
}
