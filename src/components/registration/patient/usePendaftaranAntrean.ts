import { useEffect, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { SEBELUM_POLI } from "@/lib/antrean/aturan/alur";
import { getAntrean } from "@/lib/api/antrean/antrean";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { toast } from "@/lib/ui/toastStore";
import type { KunjunganForm } from "./modals/daftar-kunjungan/config";

export interface PendaftaranAntrean {
  pasienId: string;
  kodebooking: string;
  initial: Partial<KunjunganForm>;
  terbuka: boolean;
  terpakai: boolean;
}

function alasanTertutup(a: AntreanDTO, pasienId: string): string | null {
  if (a.pasien && a.pasien.id !== pasienId) return `Nomor ${a.nomor} milik pasien lain.`;
  if (a.kunjunganId) return `Nomor ${a.nomor} sudah dipakai untuk mendaftar kunjungan.`;
  return SEBELUM_POLI.includes(a.status) ? null : `Nomor ${a.nomor} sudah tidak aktif.`;
}

const isianAwal = ({ poli, dokter }: AntreanDTO): Partial<KunjunganForm> => ({
  unit: "Rawat Jalan",
  ...(poli && { poli: poli.nama, poliRuanganId: poli.locationId }),
  ...(poli && dokter && { dpjpId: dokter.id, dpjpNama: dokter.nama }),
});

export function usePendaftaranAntrean(antreanId: string | null, pasienId: string, langsungBuka: boolean) {
  const [terbuka] = useState(langsungBuka);
  const [antrean, setAntrean] = useState<PendaftaranAntrean | null>(null);
  const [selesaiDimuat, setSelesaiDimuat] = useState<string | null>(null);

  useEffect(() => {
    if (!antreanId) return;
    const kontrol = new AbortController();
    getAntrean(antreanId, kontrol.signal)
      .then((a) => {
        const alasan = alasanTertutup(a, pasienId);
        if (alasan) toast.info("Antrean tidak bisa didaftarkan", alasan);
        else setAntrean({ pasienId, kodebooking: a.kodebooking, initial: isianAwal(a), terbuka, terpakai: false });
      })
      .catch((e) => {
        if (!kontrol.signal.aborted) toast.error("Data antrean belum bisa dimuat", pesanGalat(e));
      })
      .finally(() => {
        if (!kontrol.signal.aborted) setSelesaiDimuat(antreanId);
      });
    return () => kontrol.abort();
  }, [antreanId, pasienId, terbuka]);

  return {
    antrean,
    memuatAntrean: antreanId !== null && antreanId !== selesaiDimuat,
    tutupAntrean: () => setAntrean((a) => (a && !a.terpakai ? { ...a, terbuka: false } : null)),
    pakaiAntrean: () => setAntrean((a) => a && { ...a, terpakai: true }),
  };
}
