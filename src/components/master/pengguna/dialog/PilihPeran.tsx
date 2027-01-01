import { useId } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { tanpaUnitRawat } from "@/lib/pengguna/akun";
import { PERAN_ADMIN, PERAN_PER_KELOMPOK, cfgPeran, dikenal, type KelompokPeran } from "@/lib/pengguna/peran";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";

const TERPILIH: Record<KelompokPeran, string> = {
  sistem: "has-data-[state=checked]:bg-rose-50 has-data-[state=checked]:ring-rose-500",
  klinis: "has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-emerald-600",
  penunjang: "has-data-[state=checked]:bg-sky-50 has-data-[state=checked]:ring-sky-500",
  administrasi: "has-data-[state=checked]:bg-amber-50 has-data-[state=checked]:ring-amber-500",
  perangkat: "has-data-[state=checked]:bg-slate-100 has-data-[state=checked]:ring-slate-500",
};

export function PilihPeran({ id, nilai, onUbah, bolehAdmin, unitKerja, jenisRuangan, saran, galat }: {
  id: string;
  nilai: readonly string[];
  onUbah: (nilai: string[]) => void;
  bolehAdmin: boolean;
  unitKerja: string | null;
  jenisRuangan?: readonly string[];
  saran: string | null;
  galat?: string;
}) {
  const uid = useId();
  const lain = nilai.filter((kunci) => !dikenal(kunci));
  const kelompok = [...PERAN_PER_KELOMPOK, ...(lain.length > 0 ? [{ kelompok: "perangkat" as const, label: "Lainnya", peran: lain }] : [])];

  return (
    <section data-medan={kunciMedan(id, "roles")} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-xs">
      <fieldset className="@container min-w-0" aria-describedby={`${uid}-ket`}>
        <legend className="text-xs font-medium">Peran</legend>
        <p id={`${uid}-ket`} className={cn("mt-0.5 text-[11px]", galat ? "text-rose-700" : "text-muted-foreground")}>
          {galat ?? "Boleh lebih dari satu. Menu yang terbuka adalah gabungan semua peran yang dipilih."}
        </p>
        <div className="mt-2.5 flex flex-col gap-3">
          {kelompok.map(({ kelompok: k, label, peran }) => (
            <div key={label} role="group" aria-labelledby={`${uid}-${label}`}>
              <p id={`${uid}-${label}`} className="mb-1 text-[11px] text-muted-foreground">
                {label}
              </p>
              <div className="grid gap-1.5 @sm:grid-cols-2 @xl:grid-cols-3">
                {peran.map((kunci) => {
                  const { label: nama, desc } = cfgPeran(kunci);
                  const terkunci = kunci === PERAN_ADMIN && !bolehAdmin;
                  return (
                    <Label
                      key={kunci}
                      htmlFor={`${uid}-${kunci}`}
                      className={cn(
                        "flex cursor-pointer items-start gap-2 rounded-lg bg-white px-2.5 py-2 text-xs font-medium ring-1 ring-slate-200 transition-colors ring-inset hover:bg-slate-50",
                        TERPILIH[k],
                        terkunci && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <Checkbox
                        id={`${uid}-${kunci}`}
                        checked={nilai.includes(kunci)}
                        disabled={terkunci}
                        onCheckedChange={(pakai) => onUbah(pakai === true ? [...nilai, kunci] : nilai.filter((n) => n !== kunci))}
                        className="mt-px"
                      />
                      <span className="min-w-0 leading-snug">
                        {nama}
                        <span className="block text-[11px] font-normal text-muted-foreground">
                          {terkunci ? "Hanya administrator yang bisa memberikannya" : desc}
                        </span>
                        {saran === kunci && <span className="block text-[11px] font-normal text-emerald-800">Sesuai profesinya</span>}
                      </span>
                    </Label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </fieldset>
      {tanpaUnitRawat(nilai, unitKerja, jenisRuangan) && (
        <Catatan nada="amber">
          Unit kerjanya belum memuat IGD, Rawat Jalan, atau Rawat Inap, jadi rekam medis belum bisa dibuka. Tambahkan lewat Ubah data pegawai, atau tugaskan ke ruangannya di Mapping Hub.
        </Catatan>
      )}
    </section>
  );
}
