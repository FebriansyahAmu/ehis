"use client";

import { useId } from "react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import type { PoliDisplayDTO } from "@/lib/schemas/antrean/display";

interface Props {
  daftar: PoliDisplayDTO[] | null;
  galat: string | null;
  onMuat: () => void;
  dipilih: readonly string[];
  onUbah: (poli: string[]) => void;
}

export function PilihPoli({ daftar, galat, onMuat, dipilih, onUbah }: Props) {
  const id = useId();
  const ganti = (poli: string, tampil: boolean) =>
    onUbah(tampil ? [...dipilih, poli] : dipilih.filter((p) => p !== poli));

  return (
    <fieldset aria-describedby={`${id}-ket`} className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-xs font-medium">Poliklinik yang tampil</legend>
      <div className="flex items-start justify-between gap-3">
        <p id={`${id}-ket`} className="text-xs text-muted-foreground">
          {dipilih.length > 0
            ? "Hanya pasien poliklinik terpilih yang dipanggil di layar ini."
            : "Semua poliklinik tampil. Centang untuk membatasi."}
        </p>
        {dipilih.length > 0 && (
          <Button type="button" variant="ghost" size="xs" onClick={() => onUbah([])}>
            Tampilkan semua
          </Button>
        )}
      </div>
      {galat && <GalatSederhana judul="Daftar poliklinik belum termuat" pesan={galat} onUlang={onMuat} />}
      {!daftar && !galat && <Skeleton className="h-28 rounded-lg" />}
      {daftar && (
        <ul className="flex flex-col">
          {daftar.map((p) => (
            <li key={p.id}>
              <label className="flex min-h-8 items-center gap-2.5 rounded-md px-2 text-xs hover:bg-muted pointer-coarse:min-h-11">
                <Checkbox checked={dipilih.includes(p.id)} onCheckedChange={(v) => ganti(p.id, v === true)} />
                <span className="min-w-0 flex-1 truncate">{p.nama}</span>
                <span className="text-muted-foreground">{p.kode}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
