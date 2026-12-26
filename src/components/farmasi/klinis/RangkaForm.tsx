import type { ReactNode } from "react";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { TombolBatal } from "@/components/shared/draf/TombolBatal";
import { KakiForm } from "@/components/shared/KakiForm";
import type { FormKlinisState } from "./useFormKlinis";

export function RangkaForm({ form, judul, simpan, children }: { form: FormKlinisState; judul: string; simpan: string; children: ReactNode }) {
  const { lanjutan, berubah, galatKirim, memproses } = form;
  return (
    <form
      noValidate
      aria-label={judul}
      onSubmit={(e) => {
        e.preventDefault();
        void form.simpan();
      }}
      className="space-y-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200"
    >
      <h4 className="text-sm font-semibold text-slate-900">{judul}</h4>
      {lanjutan && <LanjutanDraf pada={lanjutan.pada} judulBuang="Ulangi isian dari awal?" isian={[judul]} onUlang={form.ulang} />}
      {children}
      <KakiForm
        simpan={simpan}
        galat={galatKirim}
        memproses={memproses}
        batal={<TombolBatal berubah={berubah} isian={judul} disabled={memproses} onBatal={form.tutup} />}
        className="border-t border-slate-100 pt-3"
      />
    </form>
  );
}
