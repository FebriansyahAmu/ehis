import { InputAngka, MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { Medan } from "@/components/shared/Medan";
import { Input } from "@/components/ui/input";
import { dayaTampung } from "@/lib/master/jadwalDokter/isianSesi";
import { cn } from "@/lib/ui/utils";
import { PilihHari } from "./PilihHari";
import type { FormSesi } from "./useIsianSesi";

const JAM = [
  { kunci: "jamMulai", label: "Jam mulai", contoh: "08:00" },
  { kunci: "jamSelesai", label: "Jam selesai", contoh: "12:00" },
] as const;

const ANGKA = [
  { kunci: "kuotaJkn", label: "Kuota JKN" },
  { kunci: "kuotaNonJkn", label: "Kuota non-JKN" },
  { kunci: "menitPerPasien", label: "Menit per pasien" },
] as const;

function DayaTampung({ form }: { form: FormSesi }) {
  const daya = dayaTampung(form.isian);
  if (!daya) return null;
  if (daya.kuota === 0) {
    return <p className="text-[11px] text-amber-800">Kuota masih 0, jadi sesi ini belum bisa dipilih pasien.</p>;
  }
  const berlebih = daya.kuota > daya.pasien;
  return (
    <p className={cn("text-[11px] tabular-nums", berlebih ? "text-amber-800" : "text-muted-foreground")}>
      Sesi ini cukup untuk sekitar {daya.pasien} pasien, kuotanya {daya.kuota}.
      {berlebih && " Pasien terakhir bisa dilayani sesudah jam selesai."}
    </p>
  );
}

export function IsianSesi({ form, banyakHari }: { form: FormSesi; banyakHari: boolean }) {
  const { isian, galat, idMedan, ubah, selesaiJam } = form;
  return (
    <div className="flex flex-col gap-4">
      <PilihHari
        id={idMedan("hari")}
        nilai={isian.hari}
        banyak={banyakHari}
        galat={galat.hari}
        onUbah={(hari) => ubah("hari", hari)}
      />
      <div className="grid grid-cols-2 gap-3">
        {JAM.map(({ kunci, label, contoh }) => (
          <Medan key={kunci} id={idMedan(kunci)} label={label} galat={galat[kunci]}>
            {(atribut) => (
              <Input
                {...atribut}
                value={isian[kunci]}
                maxLength={5}
                autoComplete="off"
                placeholder={contoh}
                onChange={(e) => ubah(kunci, e.target.value)}
                onBlur={() => selesaiJam(kunci)}
                className={cn(MEDAN_INPUT, "tabular-nums")}
              />
            )}
          </Medan>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {ANGKA.map(({ kunci, label }) => (
          <Medan key={kunci} id={idMedan(kunci)} label={label} galat={galat[kunci]}>
            {(atribut) => (
              <InputAngka
                {...atribut}
                label={label.toLowerCase()}
                value={isian[kunci]}
                placeholder="0"
                onChange={(v) => ubah(kunci, v)}
              />
            )}
          </Medan>
        ))}
      </div>
      <DayaTampung form={form} />
      <p aria-live="polite" className="sr-only">
        {form.diumumkan}
      </p>
    </div>
  );
}
