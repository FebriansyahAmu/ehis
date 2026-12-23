"use client";

import { useId, useState, type ReactNode } from "react";
import { CalendarClock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU, KolomSaring, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { cariJadwal, cocokSaring, type SaringJadwal } from "@/lib/master/jadwalDokter/pekan";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { RingkasanPraktik } from "./RingkasanPraktik";
import type { AksiSesi } from "./SelHari";
import { TabelPekan } from "./TabelPekan";
import { useHariIni } from "./useHariIni";

const SARING: readonly { value: SaringJadwal; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "hariIni", label: "Praktik hari ini" },
  { value: "kosong", label: "Belum ada jam" },
  { value: "libur", label: "Cuti atau nonaktif" },
];

export function JadwalPekan({
  jadwal,
  tombol,
  kosong,
  aksi,
  menu,
}: {
  jadwal: readonly JadwalDokterDTO[];
  tombol?: ReactNode;
  kosong: ReactNode;
  aksi?: AksiSesi;
  menu?: (jadwal: JadwalDokterDTO) => ReactNode;
}) {
  const id = useId();
  const hari = useHariIni();
  const [cari, setCari] = useState("");
  const [saring, setSaring] = useState<SaringJadwal>("semua");
  const baris = cariJadwal(jadwal, { cari, saring, hari });

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Jadwal praktik sepekan"
          deskripsi="Dasar jam layanan dan kuota nomor antrean poliklinik"
        >
          {tombol}
        </KepalaKartu>
        {jadwal.length === 0 ? (
          <KosongData
            ikon={CalendarClock}
            judul="Belum ada jadwal dokter"
            deskripsi="Selama belum ada jadwal, pasien tidak bisa memilih dokter saat mengambil nomor antrean poliklinik."
          >
            {kosong}
          </KosongData>
        ) : (
          <>
            <RingkasanPraktik jadwal={jadwal} hari={hari} />
            <div className="flex flex-wrap items-center gap-2 px-4">
              <SegmenFilter<SaringJadwal>
                label="Saring jadwal"
                value={saring}
                onChange={setSaring}
                opsi={SARING.map((o) => ({
                  ...o,
                  jumlah: jadwal.filter((j) => cocokSaring(j, o.value, hari)).length,
                }))}
              />
              <KolomSaring
                id={`${id}-cari`}
                value={cari}
                onChange={setCari}
                label="Cari dokter atau poli"
                placeholder="Nama dokter atau poli"
              />
            </div>
            {baris.length === 0 ? (
              <SaringKosong
                pesan="Tidak ada jadwal yang cocok."
                onReset={() => {
                  setSaring("semua");
                  setCari("");
                }}
              />
            ) : (
              <TabelPekan jadwal={baris} hari={hari} judulId={`${id}-judul`} aksi={aksi} menu={menu} />
            )}
          </>
        )}
      </section>
    </Card>
  );
}
