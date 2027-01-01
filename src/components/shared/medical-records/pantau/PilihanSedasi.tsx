import { Segmen } from "@/components/shared/landing/Segmen";
import { ALASAN_PER_PENILAIAN, ARTI_RASS, BAGIAN_CPOT, LABEL_ALASAN_PANTAU, RASS_TERENDAH, RASS_TERTINGGI, SKALA_CPOT } from "@/lib/intensif/pantau/isi";
import { cpotNyeri, totalCpot } from "@/lib/intensif/pantau/nilai";
import { tulisRass } from "@/lib/intensif/pantau/baca";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { AlasanTertulis, MenuAlasan } from "../ttv/AlasanDinilai";
import { CHIP_RAPAT, PilihanNyeri } from "../ttv/bagianVital";
import { PilihanChip, type OpsiChip } from "../ttv/PilihanChip";
import type { PropsIsian } from "../ttv/propsIsian";
import { gantiSkalaNyeri, memakaiCpot, pantauDari, pilihAlasanPantau, type IsianPantau } from "./isianPantau";

const RASS: readonly OpsiChip[] = Array.from({ length: RASS_TERTINGGI - RASS_TERENDAH + 1 }, (_, i) => {
  const nilai = RASS_TERTINGGI - i;
  return { nilai: String(nilai), label: tulisRass(nilai) };
});

export function PilihanRass({ id, isian, galat, onUbah }: PropsIsian<IsianPantau>) {
  const alasan = isian.alasanPantau.rass;
  if (alasan) {
    return (
      <div data-medan={kunciMedan(id, "rass")} className="min-w-0">
        <p className="mb-1 flex min-h-6 items-center text-xs font-medium text-slate-800">RASS</p>
        <AlasanTertulis judul="RASS" teks={LABEL_ALASAN_PANTAU[alasan]} onHapus={() => onUbah(pilihAlasanPantau(isian, "rass", null))} />
      </div>
    );
  }
  return (
    <PilihanChip
      id={kunciMedan(id, "rass")}
      judul="RASS, tingkat sedasi"
      opsi={RASS}
      nilai={isian.rass}
      onUbah={(rass) => onUbah({ rass })}
      galat={galat.rass}
      ket={ARTI_RASS[isian.rass] ?? "+4 sangat gelisah, 0 sadar dan tenang, −5 tidak merespons"}
      aksi={<MenuAlasan judul="RASS" opsi={ALASAN_PER_PENILAIAN.rass} label={LABEL_ALASAN_PANTAU} onPilih={(a) => onUbah(pilihAlasanPantau(isian, "rass", a))} />}
      className={CHIP_RAPAT}
    />
  );
}

function PilihanCpot({ id, isian, galat, onUbah }: PropsIsian<IsianPantau>) {
  const { cpot } = pantauDari(isian);
  const total = cpot && totalCpot(cpot);
  return (
    <div data-medan={kunciMedan(id, "cpot")} role="group" aria-label="CPOT" className="min-w-0 space-y-2">
      <div className="grid gap-x-4 gap-y-2 @3xl:grid-cols-2">
        {BAGIAN_CPOT.map((bagian) => (
          <PilihanChip
            key={bagian}
            id={kunciMedan(id, `cpot-${bagian}`)}
            judul={SKALA_CPOT[bagian].judul}
            opsi={SKALA_CPOT[bagian].arti.map((arti, skor) => ({ nilai: String(skor), label: String(skor), ket: arti }))}
            nilai={String(isian.cpot[bagian] ?? "")}
            onUbah={(skor) => onUbah({ cpot: { ...isian.cpot, [bagian]: Number(skor) } })}
          />
        ))}
      </div>
      <p role="status" className={galat.cpot ? "text-[11px] text-rose-700" : "text-[11px] text-slate-600 tabular-nums"}>
        {galat.cpot ?? (total === null ? "Pilih keempat bagiannya" : `CPOT ${total} dari 8, ${cpotNyeri(total) ? "ada tanda nyeri" : "tidak ada tanda nyeri"}`)}
      </p>
    </div>
  );
}

export function NyeriDuaSkala(props: PropsIsian<IsianPantau>) {
  const { isian, onUbah } = props;
  const cpot = memakaiCpot(isian);
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-xs font-medium text-slate-800">Nyeri dinilai dengan</span>
        <Segmen
          label="Skala nyeri yang dipakai"
          value={cpot ? "cpot" : "angka"}
          onChange={(skala) => (skala === "cpot") !== cpot && onUbah(gantiSkalaNyeri(isian, skala === "cpot"))}
          opsi={[{ value: "angka", label: "Jawaban pasien" }, { value: "cpot", label: "CPOT, pasien tidak bisa menjawab" }]}
        />
      </div>
      {cpot ? <PilihanCpot {...props} /> : <PilihanNyeri {...props} />}
    </div>
  );
}
