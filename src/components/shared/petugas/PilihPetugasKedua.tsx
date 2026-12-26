"use client";

import { RotateCcw } from "lucide-react";
import { Medan } from "@/components/shared/Medan";
import { PilihDaftar, type OpsiDaftar } from "@/components/shared/PilihDaftar";
import { Button } from "@/components/ui/button";
import { useMuat, type Ambil } from "@/hooks/useMuat";
import type { PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";

const keOpsi = ({ pegawaiId, nama, profesi, diRuangan }: PetugasPilihanDTO): OpsiDaftar => ({
  id: pegawaiId,
  nama,
  ket: diRuangan ? `${profesi}, bertugas di sini` : profesi,
});

export function PilihPetugasKedua({ id, label, ket, kosong, galat, nilai, ambil, onPilih }: {
  id: string;
  label: string;
  ket: string;
  kosong: string;
  galat: string | null;
  nilai: string;
  ambil: Ambil<PetugasPilihanDTO[]>;
  onPilih: (petugas: PetugasPilihanDTO) => void;
}) {
  const { data, galat: galatMuat, memuat, muat } = useMuat(ambil);
  const opsi = [...(data ?? [])].sort((a, b) => Number(b.diRuangan) - Number(a.diRuangan)).map(keOpsi);
  const tidakAda = data?.length === 0;

  function pilih(pegawaiId: string) {
    const petugas = data?.find((p) => p.pegawaiId === pegawaiId);
    if (petugas) onPilih(petugas);
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Medan id={id} label={label} galat={galat} ket={tidakAda ? <span className="font-medium text-amber-800">{kosong}</span> : ket}>
        {(atribut) => (
          <PilihDaftar opsi={opsi} nilai={nilai} onPilih={pilih} memuat={memuat} placeholder="Pilih petugas" kosong={kosong} atribut={atribut} />
        )}
      </Medan>
      {galatMuat && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-[11px] text-rose-700">
          Daftar petugas belum bisa dimuat. {galatMuat}
          <Button type="button" variant="outline" size="xs" onClick={() => void muat()}>
            <RotateCcw aria-hidden="true" />Coba lagi
          </Button>
        </div>
      )}
    </div>
  );
}
