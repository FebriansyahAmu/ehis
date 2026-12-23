"use client";

import { useId, useState } from "react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { DialogIsian } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { PilihDaftar } from "@/components/shared/PilihDaftar";
import type { Kirim } from "@/hooks/useKirim";
import { useMuat } from "@/hooks/useMuat";
import { buatJadwalDokter, getPilihanJadwal } from "@/lib/api/master/jadwalDokter";
import { sesiKosong, slotDari } from "@/lib/master/jadwalDokter/isianSesi";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { toast } from "@/lib/ui/toastStore";
import { IsianSesi } from "./IsianSesi";
import { PeringatanBentrok } from "./PeringatanBentrok";
import { useIsianSesi } from "./useIsianSesi";

export function JadwalBaruDialog({
  buka,
  onBuka,
  semua,
  kirim,
}: {
  buka: boolean;
  onBuka: (buka: boolean) => void;
  semua: readonly JadwalDokterDTO[];
  kirim: Kirim<JadwalDokterDTO[]>;
}) {
  const id = useId();
  const pilihan = useMuat(getPilihanJadwal);
  const form = useIsianSesi(sesiKosong());
  const [dokterId, setDokterId] = useState<string | null>(null);
  const [poliId, setPoliId] = useState<string | null>(null);
  const [dikirim, setDikirim] = useState(false);

  const dokter = (pilihan.data?.dokter ?? []).map((d) => ({ id: d.id, nama: d.nama, ket: d.spesialis }));
  const poli = pilihan.data?.poli ?? [];
  const sudahAda = semua.some((j) => j.dokter.id === dokterId && j.poli.locationId === poliId);
  const galatDokter = dikirim && dokterId === null ? "Pilih dokter" : null;
  const galatPoli = sudahAda
    ? "Dokter ini sudah punya jadwal di poliklinik ini. Tambahkan sesi di jadwal itu."
    : dikirim && poliId === null
      ? "Pilih poliklinik"
      : null;

  function simpan() {
    setDikirim(true);
    if (dokterId === null || poliId === null || sudahAda) {
      document.getElementById(dokterId === null ? `${id}-dokter` : `${id}-poli`)?.focus();
      return null;
    }
    if (!form.periksa()) return null;
    return kirim(async () => {
      const baru = await buatJadwalDokter({ dokterId, locationId: poliId, slots: slotDari(form.isian) });
      toast.success("Jadwal dokter ditambahkan", `${baru.dokter.nama}, ${baru.poli.nama}`);
    });
  }

  return (
    <DialogIsian
      buka={buka}
      onBuka={onBuka}
      judul="Tambah jadwal dokter"
      deskripsi="Pilih dokter, poliklinik, dan sesi pertamanya. Sesi lain bisa ditambahkan sesudah jadwal tersimpan."
      simpan="Tambah jadwal"
      onSimpan={simpan}
    >
      {pilihan.galat && (
        <GalatSederhana judul="Daftar dokter dan poli belum termuat" pesan={pilihan.galat} onUlang={() => void pilihan.muat()} />
      )}
      <Medan id={`${id}-dokter`} label="Dokter" galat={galatDokter}>
        {(atribut) => (
          <PilihDaftar
            atribut={atribut}
            opsi={dokter}
            nilai={dokterId}
            onPilih={setDokterId}
            memuat={pilihan.memuat}
            placeholder="Pilih dokter"
            kosong="Belum ada dokter aktif di Master Dokter"
          />
        )}
      </Medan>
      <Medan id={`${id}-poli`} label="Poliklinik" galat={galatPoli}>
        {(atribut) => (
          <PilihDaftar
            atribut={atribut}
            opsi={poli}
            nilai={poliId}
            onPilih={setPoliId}
            memuat={pilihan.memuat}
            placeholder="Pilih poliklinik"
            kosong="Belum ada poliklinik di Master Unit dan Ruangan"
          />
        )}
      </Medan>
      <IsianSesi form={form} banyakHari />
      <PeringatanBentrok semua={semua} dokterId={dokterId} isian={form.isian} />
    </DialogIsian>
  );
}
