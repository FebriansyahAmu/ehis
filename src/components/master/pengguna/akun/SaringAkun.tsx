import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Segmen, SENTUH, type OpsiSegmen } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { DOT } from "@/components/bpjs/shared/badge";
import { PERAN_PER_KELOMPOK, ROLE_CFG } from "@/lib/pengguna/peran";
import { UNIT_KERJA } from "@/lib/pengguna/unitKerja";
import { StatusAkun } from "@/lib/schemas/user";
import { cn } from "@/lib/ui/utils";
import { STATUS_AKUN } from "./akunUi";
import { SEMUA, type DaftarAkunDimuat, type SaringanAkun } from "./useDaftarAkun";

function PilihSaringan({ label, semua, nilai, onUbah, children }: {
  label: string;
  semua: string;
  nilai: string;
  onUbah: (nilai: string) => void;
  children: ReactNode;
}) {
  return (
    <Select value={nilai} onValueChange={onUbah}>
      <SelectTrigger
        size="sm"
        aria-label={label}
        className={cn("max-w-48 border-0 px-2 text-xs shadow-none data-[size=sm]:h-7", nilai === SEMUA ? "bg-slate-100" : "bg-emerald-50 text-emerald-900")}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent data-accent="emerald" position="popper" className="max-h-80">
        <SelectItem value={SEMUA} className="text-xs">
          {semua}
        </SelectItem>
        {children}
      </SelectContent>
    </Select>
  );
}

const OPSI_STATUS: OpsiSegmen<SaringanAkun["status"]>[] = [
  { value: SEMUA, label: "Semua" },
  ...StatusAkun.options.map((status) => ({ value: status, label: STATUS_AKUN[status].label, dot: DOT[STATUS_AKUN[status].nada] })),
];

export function SaringAkun({ muatan }: { muatan: DaftarAkunDimuat }) {
  const { saringan, saring, jumlahSaringan, hapusSaringan } = muatan;
  return (
    <div className="flex flex-wrap items-center gap-2 pointer-coarse:gap-y-4">
      <Segmen label="Saring status akun" value={saringan.status} onChange={(status) => saring({ status })} opsi={OPSI_STATUS} />
      <PilihSaringan label="Saring peran" semua="Semua peran" nilai={saringan.peran} onUbah={(peran) => saring({ peran })}>
        {PERAN_PER_KELOMPOK.map(({ kelompok, label, peran }) => (
          <SelectGroup key={kelompok}>
            <SelectLabel className="text-[11px]">{label}</SelectLabel>
            {peran.map((kunci) => (
              <SelectItem key={kunci} value={kunci} className="text-xs">
                {ROLE_CFG[kunci].label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </PilihSaringan>
      <PilihSaringan label="Saring unit kerja" semua="Semua unit" nilai={saringan.unit} onUbah={(unit) => saring({ unit })}>
        {UNIT_KERJA.map((unit) => (
          <SelectItem key={unit} value={unit} className="text-xs">
            {unit}
          </SelectItem>
        ))}
      </PilihSaringan>
      {jumlahSaringan > 0 && (
        <Button type="button" variant="ghost" size="xs" onClick={hapusSaringan} className={SENTUH}>
          <X aria-hidden="true" />
          Hapus saringan
        </Button>
      )}
    </div>
  );
}
