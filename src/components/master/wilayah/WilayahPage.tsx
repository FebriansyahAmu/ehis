"use client";

import { Hospital, MapPinned, MapPinOff } from "lucide-react";
import { Halaman, KepalaHalaman } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { KolomCari } from "@/components/shared/daftar/KolomCari";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { IsiWilayahDTO } from "@/lib/api/wilayah";
import { BATAS_CARI_WILAYAH } from "@/lib/master/wilayah/cari";
import { tingkatKode } from "@/lib/master/wilayah/kode";
import { lingkupCari, useAlamatWilayah } from "./alamatWilayah";
import { HasilCari } from "./cari/HasilCari";
import { KartuWilayah } from "./KartuWilayah";
import { JelajahWilayah } from "./kolom/JelajahWilayah";
import { navigasiPanah } from "./navigasiPanah";
import { useCariWilayah } from "./useCariWilayah";
import { useFokusDaftar } from "./useFokusDaftar";
import { useJelajahWilayah } from "./useJelajahWilayah";

const PETUNJUK_CARI = "Kode boleh ditulis tanpa titik. Di komputer: tekan / untuk mencari, tombol panah untuk berpindah.";

interface Props {
  awal: IsiWilayahDTO | null;
  kodeRs: string | null;
}

export function WilayahPage({ awal, kodeRs }: Props) {
  const alamat = useAlamatWilayah();
  const { kode, cari } = alamat;
  const { kolom, nama, takDikenal, ulangi } = useJelajahWilayah(kode, awal);
  const pencarian = useCariWilayah(alamat);
  const { buka } = pencarian;
  const refTerdalam = useFokusDaftar(cari ? "cari" : kode);
  const terdalam = kolom.at(-1);

  return (
    <Halaman className="pas-layar:h-full">
      <KepalaHalaman ikon={MapPinned} judul="Wilayah Kemendagri" deskripsi="Kode dan nama resmi provinsi sampai desa, dipakai untuk alamat pasien dan pengiriman ke SATUSEHAT.">
        {kodeRs && (
          <Button variant="outline" size="xs" onClick={() => buka(kodeRs)} className={SENTUH}>
            <Hospital aria-hidden="true" className="text-amber-700" />
            Wilayah rumah sakit
          </Button>
        )}
      </KepalaHalaman>

      <div onKeyDown={navigasiPanah} className="flex min-w-0 flex-col gap-4 pas-layar:min-h-0 pas-layar:flex-1">
        <KolomCari
          label="Cari wilayah"
          placeholder="Nama wilayah atau kode, misalnya Tomohon atau 71.73"
          petunjuk={pencarian.kurang ? `Ketik paling sedikit ${BATAS_CARI_WILAYAH.min} huruf.` : PETUNJUK_CARI}
          perhatian={pencarian.kurang}
          nilai={pencarian.teks}
          onUbah={pencarian.setTeks}
          onCari={pencarian.cariSekarang}
          mencari={pencarian.mencari}
        />
        {cari && <HasilCari alamat={alamat} namaLingkup={nama[tingkatKode(lingkupCari(kode)) - 1] ?? null} pencarian={pencarian} />}
        {!cari && takDikenal && <TidakDikenal kode={kode} onBuka={buka} />}
        {!cari && !takDikenal && (
          <>
            <KartuWilayah kode={kode} nama={nama} jumlah={terdalam?.data?.jumlah ?? null} gagal={!!terdalam?.galat} onBuka={buka} />
            <JelajahWilayah refTerdalam={refTerdalam} kode={kode} kodeRs={kodeRs} kolom={kolom} nama={nama} onBuka={buka} onUlang={ulangi} />
          </>
        )}
      </div>

      <p className="shrink-0 text-[11px]/relaxed text-muted-foreground">
        Sumber: Kepmendagri 300.2.2-2430 Tahun 2025. BPJS Kesehatan dan BPS memakai kode wilayah yang berbeda.
      </p>
    </Halaman>
  );
}

function TidakDikenal({ kode, onBuka }: { kode: string; onBuka: (kode: string) => void }) {
  return (
    <Card className={KARTU}>
      <Empty className="gap-3 p-8 md:p-10">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="mb-0 bg-amber-50 text-amber-700">
            <MapPinOff aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-sm">Kode {kode} tidak ditemukan</EmptyTitle>
          <EmptyDescription className="text-xs/relaxed">Kodenya mungkin salah ketik, atau wilayahnya sudah dimekarkan.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button size="xs" onClick={() => onBuka("")}>
            Lihat semua provinsi
          </Button>
        </EmptyContent>
      </Empty>
    </Card>
  );
}
