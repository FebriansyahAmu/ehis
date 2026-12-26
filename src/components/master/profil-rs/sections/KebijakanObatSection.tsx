import { useId } from "react";
import { useCan } from "@/components/auth/Can";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useAksi } from "@/hooks/useAksi";
import { useMuat } from "@/hooks/useMuat";
import { getKebijakanObat, simpanKebijakanObat } from "@/lib/api/master/kebijakanObat";
import { KELOMPOK_BERHENTI, LABEL_BERHENTI, type KelompokBerhenti } from "@/lib/resep/obatBerjalan";
import { toast } from "@/lib/ui/toastStore";

export default function KebijakanObatSection() {
  const uid = useId();
  const can = useCan();
  const { data, galat, muat, ganti } = useMuat(getKebijakanObat);
  const { memproses, galat: galatSimpan, jalankan } = useAksi();
  const bisaUbah = can("master.konfigurasi", "update");

  const ubah = (kelompok: KelompokBerhenti, aktif: boolean) =>
    jalankan(async () => {
      if (!data) return;
      const lain = data.berhentiOtomatis.filter((k) => k !== kelompok);
      ganti(await simpanKebijakanObat({ berhentiOtomatis: aktif ? [...lain, kelompok] : lain }));
      toast.success("Kebijakan obat tersimpan", `${LABEL_BERHENTI[kelompok]} ${aktif ? "berhenti sendiri di akhir durasinya" : "berjalan sampai dihentikan dokter"}`);
    });

  return (
    <section aria-labelledby={`${uid}-judul`} className="max-w-xl space-y-4 p-5">
      <div>
        <h2 id={`${uid}-judul`} className="text-sm font-semibold text-slate-900">Berhenti sendiri di akhir durasi</h2>
        <p className="mt-1 text-xs/relaxed text-slate-600">
          Untuk pasien rawat inap. Obat di kelompok yang dinyalakan tidak diminta lagi di MAR sesudah durasi resepnya habis, kecuali dokter
          melanjutkannya. Obat di kelompok lain tetap diminta dan hanya diberi tanda lewat durasi.
        </p>
      </div>
      <GalatMuatan sebutan="Kebijakan obat" adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && <Skeleton className="h-44 rounded-xl" />}
      {data && (
        <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
          {KELOMPOK_BERHENTI.map((kelompok) => (
            <li key={kelompok} className="flex items-center gap-3 px-4 py-3">
              <Label htmlFor={`${uid}-${kelompok}`} className="flex-1 text-xs font-medium text-slate-900">{LABEL_BERHENTI[kelompok]}</Label>
              <Switch
                id={`${uid}-${kelompok}`}
                checked={data.berhentiOtomatis.includes(kelompok)}
                disabled={!bisaUbah || memproses}
                onCheckedChange={(aktif) => void ubah(kelompok, aktif)}
                className="data-[state=checked]:bg-emerald-600"
              />
            </li>
          ))}
        </ul>
      )}
      <p role="alert" className="text-xs text-rose-700 empty:hidden">{galatSimpan}</p>
    </section>
  );
}
