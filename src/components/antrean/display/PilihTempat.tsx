"use client";

import { useId } from "react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import type { TempatDisplayDTO } from "@/lib/schemas/antrean/display";
import { cn } from "@/lib/ui/utils";
import { Catatan, SENTUH } from "../shared/antreanUi";

export interface TeksPilihTempat {
  tempat: string;
  label: string;
  semua: string;
  dibatasi: string;
  galat: string;
  kosong: string;
}

interface Props {
  teks: TeksPilihTempat;
  daftar: TempatDisplayDTO[] | null;
  galat: string | null;
  onMuat: () => void;
  dipilih: readonly string[];
  hilang: number;
  onUbah: (dipilih: string[]) => void;
}

export function PilihTempat({ teks, daftar, galat, onMuat, dipilih, hilang, onUbah }: Props) {
  const id = useId();
  const dibatasi = dipilih.length > 0 || hilang > 0;
  const ganti = (tempat: string, tampil: boolean) =>
    onUbah(tampil ? [...dipilih, tempat] : dipilih.filter((t) => t !== tempat));

  return (
    <fieldset aria-describedby={`${id}-ket`} className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-xs font-medium">{teks.label}</legend>
      <div className="flex items-start justify-between gap-3">
        <p id={`${id}-ket`} className="text-xs text-muted-foreground">
          {dibatasi ? teks.dibatasi : teks.semua}
        </p>
        {dibatasi && (
          <Button type="button" variant="ghost" size="xs" onClick={() => onUbah([])}>
            Tampilkan semua
          </Button>
        )}
      </div>
      {hilang > 0 && (
        <Catatan nada="amber">
          {hilang} pilihan lama sudah tidak ada di Pengaturan antrean.{" "}
          {dipilih.length > 0 ? (
            <Button
              type="button"
              variant="link"
              size="xs"
              onClick={() => onUbah([...dipilih])}
              className={cn(SENTUH, "h-auto p-0 text-amber-900 underline")}
            >
              Buang pilihan lama
            </Button>
          ) : (
            `Centang ${teks.tempat} untuk layar ini, atau tampilkan semua.`
          )}
        </Catatan>
      )}
      {galat && !daftar && <GalatSederhana judul={teks.galat} pesan={galat} onUlang={onMuat} />}
      {!daftar && !galat && <Skeleton className="h-28 rounded-lg" />}
      {daftar?.length === 0 && <p className="text-xs text-muted-foreground">{teks.kosong}</p>}
      {daftar && daftar.length > 0 && (
        <ul className="flex flex-col">
          {daftar.map((t) => (
            <li key={t.id}>
              <label className="flex min-h-8 items-center gap-2.5 rounded-md px-2 text-xs hover:bg-muted pointer-coarse:min-h-11">
                <Checkbox checked={dipilih.includes(t.id)} onCheckedChange={(v) => ganti(t.id, v === true)} />
                <span className="min-w-0 flex-1 truncate">{t.nama}</span>
                <span className="max-w-1/2 truncate text-muted-foreground">{t.ket}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
