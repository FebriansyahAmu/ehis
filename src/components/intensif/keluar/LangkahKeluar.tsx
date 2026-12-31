import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Langkah, type StatusLangkah } from "@/components/shared/langkah/Langkah";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import type { ButirLangkah } from "./susunLangkah";

const status = ({ selesai, terkunci }: ButirLangkah): StatusLangkah => {
  if (terkunci) return "terkunci";
  return selesai ? "selesai" : "aktif";
};

export function LangkahKeluar({ langkah, terakhir, terbuka, onBuka, children }: {
  langkah: ButirLangkah;
  terakhir: boolean;
  terbuka: boolean;
  onBuka: (buka: boolean) => void;
  children: ReactNode;
}) {
  const { no, judul, ket, selesai, terkunci } = langkah;
  return (
    <Langkah
      no={no}
      judul={judul}
      ket={<span className={cn("tabular-nums", selesai && "text-emerald-800")}>{ket}</span>}
      status={status(langkah)}
      terakhir={terakhir}
      kini={terbuka}
      nada="teal"
      aksi={terkunci ? null : (
        <Button type="button" variant="ghost" size="xs" aria-expanded={terbuka} onClick={() => onBuka(!terbuka)} className={SENTUH}>
          {terbuka ? "Tutup" : selesai ? "Lihat" : "Kerjakan"}<span className="sr-only"> {judul}</span>
          <ChevronDown aria-hidden="true" className={cn("transition-transform motion-reduce:transition-none", terbuka && "rotate-180")} />
        </Button>
      )}
    >
      {terbuka && !terkunci && children}
    </Langkah>
  );
}
