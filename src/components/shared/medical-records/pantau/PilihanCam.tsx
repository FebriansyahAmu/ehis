import { Badge } from "@/components/ui/badge";
import { ALASAN_PER_PENILAIAN, LABEL_ALASAN_PANTAU } from "@/lib/intensif/pantau/isi";
import { camBisaDinilai, hasilCam } from "@/lib/intensif/pantau/nilai";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";
import { AlasanTertulis, MenuAlasan } from "../ttv/AlasanDinilai";
import { PilihanChip, type OpsiChip } from "../ttv/PilihanChip";
import type { PropsIsian } from "../ttv/propsIsian";
import { camDari, pilihAlasanPantau, rassDari, type IsianPantau, type LangkahCam } from "./isianPantau";

const YA_TIDAK: readonly OpsiChip[] = [{ nilai: "ya", label: "Ya" }, { nilai: "tidak", label: "Tidak" }];
const teks = (jawaban: boolean | null): string => (jawaban === null ? "" : jawaban ? "ya" : "tidak");

const LANGKAH: Record<LangkahCam, string> = {
  camBerubah: "1. Kesadaran berubah mendadak atau naik turun dalam 24 jam terakhir?",
  camPerhatian: "2. Uji perhatian 10 huruf: salah lebih dari 2?",
  camPikiran: "3. Empat pertanyaan dan satu perintah: salah lebih dari 1?",
};

function langkahTampil(isian: IsianPantau, rass: number): LangkahCam[] {
  if (!isian.camBerubah) return ["camBerubah"];
  return isian.camPerhatian && rass === 0 ? ["camBerubah", "camPerhatian", "camPikiran"] : ["camBerubah", "camPerhatian"];
}

function Petunjuk({ children }: { children: string }) {
  return <p className="flex min-h-7 items-center rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">{children}</p>;
}

export function PilihanCam({ id, isian, galat, onUbah }: PropsIsian<IsianPantau>) {
  const rass = rassDari(isian);
  const alasan = isian.alasanPantau.cam;
  const hasil = hasilCam(rass, camDari(isian));
  return (
    <div data-medan={kunciMedan(id, "cam")} role="group" aria-label="CAM-ICU" className="min-w-0">
      <div className="mb-1 flex min-h-6 items-center gap-2">
        <span className="text-xs font-medium text-slate-800">CAM-ICU, tanda delirium</span>
        <span role="status" className="contents">
          {hasil && <Badge className={cn("border-0", hasil === "Positif" ? "bg-amber-100 text-amber-950" : "bg-emerald-50 text-emerald-900")}>{hasil}</Badge>}
        </span>
        {!alasan && (
          <span className="ml-auto">
            <MenuAlasan judul="CAM-ICU" opsi={ALASAN_PER_PENILAIAN.cam} label={LABEL_ALASAN_PANTAU} onPilih={(a) => onUbah(pilihAlasanPantau(isian, "cam", a))} />
          </span>
        )}
      </div>
      {alasan && <AlasanTertulis judul="CAM-ICU" teks={LABEL_ALASAN_PANTAU[alasan]} onHapus={() => onUbah(pilihAlasanPantau(isian, "cam", null))} />}
      {!alasan && rass === null && <Petunjuk>Isi RASS dulu. Dinilai paling sedikit sekali tiap shift.</Petunjuk>}
      {!alasan && rass !== null && !camBisaDinilai(rass) && <Petunjuk>Belum bisa dinilai pada RASS −4 dan −5. Nilai lagi saat pasien lebih sadar.</Petunjuk>}
      {!alasan && rass !== null && camBisaDinilai(rass) && (
        <div className="space-y-2">
          {langkahTampil(isian, rass).map((langkah) => (
            <PilihanChip
              key={langkah}
              id={kunciMedan(id, langkah)}
              judul={LANGKAH[langkah]}
              opsi={YA_TIDAK}
              nilai={teks(isian[langkah])}
              onUbah={(nilai) => onUbah({ [langkah]: nilai === "ya" })}
            />
          ))}
        </div>
      )}
      {galat.cam && <p className="mt-1 text-[11px] text-rose-700">{galat.cam}</p>}
    </div>
  );
}
