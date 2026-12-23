import type { ReactNode } from "react";
import { BellRing } from "lucide-react";
import { namaPasien } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { TombolAksi } from "./TombolAksi";
import { fmtJam } from "./boardShared";

interface Props {
  antrean: AntreanDTO;
  nomor: string;
  dipanggil: boolean;
  sibuk: string | null;
  onPanggil: (a: AntreanDTO) => void;
  children: ReactNode;
}

export function PasienDiLoket({ antrean: a, nomor, dipanggil, sibuk, onPanggil, children }: Props) {
  return (
    <>
      <span className="text-xl leading-none font-semibold text-blue-800 tabular-nums">{nomor}</span>
      <div className="min-w-0 flex-1 basis-40">
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {dipanggil ? "Sedang dipanggil" : "Sedang dilayani"} · {fmtJam(a.statusAt)}
          {dipanggil && a.panggilanKe > 1 && ` · ${a.panggilanKe}× dipanggil`}
        </p>
        <p className="truncate text-xs font-medium">{namaPasien(a)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {dipanggil && (
          <TombolAksi
            variant="ghost"
            ikon={BellRing}
            berjalan={sibuk === `panggil:${a.id}`}
            terkunci={sibuk !== null}
            onClick={() => onPanggil(a)}
            className="text-amber-800 hover:bg-amber-50 hover:text-amber-900"
          >
            Panggil ulang
          </TombolAksi>
        )}
        {children}
      </div>
    </>
  );
}
