import { X } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { PilihDokter } from "./PilihDokter";
import type { DaftarDokter } from "./useDokterKunjungan";

export interface DokterDipilih {
  pegawaiId: string;
  nama: string;
}

export function PilihBanyakDokter({ id, label, ket, galat, daftar, dipilih, kecuali, maks, onUbah }: {
  id: string;
  label: string;
  ket?: string;
  galat?: string;
  daftar: DaftarDokter;
  dipilih: readonly DokterDipilih[];
  kecuali: ReadonlySet<string>;
  maks: number;
  onUbah: (dokter: DokterDipilih[]) => void;
}) {
  const terpilih = new Set(dipilih.map(({ pegawaiId }) => pegawaiId));
  const tersisa = { ...daftar, data: daftar.data?.filter(({ pegawaiId }) => !terpilih.has(pegawaiId) && !kecuali.has(pegawaiId)) ?? null };

  function lepas(pegawaiId: string) {
    onUbah(dipilih.filter((d) => d.pegawaiId !== pegawaiId));
    document.getElementById(id)?.focus();
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {dipilih.length < maks && (
        <Medan id={id} label={label} galat={galat} ket={ket}>
          {(atribut) => (
            <PilihDokter
              id={id}
              daftar={tersisa}
              pegawaiId=""
              nama=""
              onPilih={({ pegawaiId, nama }) => onUbah([...dipilih, { pegawaiId, nama }])}
              salah={!!galat}
              describedBy={atribut["aria-describedby"]}
            />
          )}
        </Medan>
      )}
      {dipilih.length > 0 && (
        <ul aria-label={`${label}, sudah dipilih`} className="flex flex-wrap gap-1.5">
          {dipilih.map(({ pegawaiId, nama }) => (
            <li key={pegawaiId} className="max-w-full">
              <Badge className="max-w-full gap-1 bg-slate-100 py-0.5 pr-0.5 text-left text-[11px] whitespace-normal text-slate-800">
                <span className="min-w-0 wrap-anywhere">{nama}</span>
                <Button type="button" variant="ghost" size="icon-xs" aria-label={`Hapus ${nama}`} onClick={() => lepas(pegawaiId)} className={cn(SENTUH, "size-5 rounded-full text-slate-600 hover:bg-slate-200 hover:text-slate-900")}>
                  <X aria-hidden="true" className="size-3" />
                </Button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
