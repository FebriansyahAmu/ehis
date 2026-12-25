import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, MonitorSmartphone, Ticket } from "lucide-react";
import { KepalaKartu, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import {
  SARING_AWAL,
  adaSaringan,
  cocokStatus,
  saringSelainStatus,
  sesuaiJenis,
  type SaringPapan,
} from "@/lib/antrean/papan/papan";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { TOMBOL_UTAMA } from "../shared/antreanUi";
import { AntreanTable, type AksiPapan } from "./AntreanTable";
import { RingkasanAntrean } from "./RingkasanAntrean";
import { SaringanAntrean } from "./SaringanAntrean";
import { JENIS_SESI, MAKS_HARI, type HariPapan } from "./boardShared";

const PER_TAMPIL = 50;
const ingatanSaring = makeIngatan<SaringPapan>({ maks: MAKS_HARI });

interface Props {
  semua: AntreanDTO[];
  sekarang: number;
  hari: HariPapan;
  aksi: AksiPapan;
}

export function KartuDaftar({ semua, sekarang, hari, aksi }: Props) {
  const id = useId();
  const jenis = aksi.sesi?.jenisPasien ?? "Semua";
  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul={hari.ini ? "Daftar antrean" : `Daftar antrean ${hari.sebutan}`}
          deskripsi={
            jenis === "Semua"
              ? "Yang masih di loket paling atas, urut jam ambil nomor"
              : `${JENIS_SESI[jenis]} saja, sesuai loket yang Anda buka`
          }
        />
        {semua.length > 0 ? (
          <DaftarTersaring
            key={hari.tanggal}
            id={id}
            semua={sesuaiJenis(semua, jenis)}
            sekarang={sekarang}
            hari={hari}
            aksi={aksi}
          />
        ) : hari.ini ? (
          <KosongHariIni />
        ) : (
          <KosongData
            ikon={Ticket}
            judul={`Tidak ada antrean ${hari.sebutan}`}
            deskripsi="Tidak ada nomor yang diambil dan tidak ada pasien yang didaftarkan untuk hari itu."
          />
        )}
      </section>
    </Card>
  );
}

function KosongHariIni() {
  return (
    <KosongData
      ikon={Ticket}
      judul="Belum ada antrean hari ini"
      deskripsi="Antrean dari anjungan dan Mobile JKN muncul di sini begitu pasien mengambil nomor."
    >
      <Button asChild size="xs" className={TOMBOL_UTAMA}>
        <Link href="/ehis-antrian/apm" target="_blank" rel="noopener">
          <MonitorSmartphone aria-hidden="true" />
          Buka anjungan
          <span className="sr-only"> (tab baru)</span>
        </Link>
      </Button>
    </KosongData>
  );
}

function DaftarTersaring({ id, semua: daftar, sekarang, hari, aksi }: Props & { id: string }) {
  const [saring, setSaring] = useNilaiIngat(ingatanSaring, hari.tanggal, SARING_AWAL);
  const [batas, setBatas] = useState(PER_TAMPIL);
  const praStatus = useMemo(() => saringSelainStatus(daftar, saring), [daftar, saring]);
  const cocok = useMemo(() => praStatus.filter((a) => cocokStatus(a.status, saring.status)), [praStatus, saring.status]);
  const kata = saring.kata.trim();

  function ubah(patch: Partial<SaringPapan>) {
    setSaring((s) => ({ ...s, ...patch }));
    setBatas(PER_TAMPIL);
  }

  return (
    <>
      <RingkasanAntrean daftar={daftar} sekarang={sekarang} hari={hari} />
      <SaringanAntrean id={id} daftar={daftar} praStatus={praStatus} saring={saring} onUbah={ubah} />
      <div className="flex flex-col gap-2 px-2">
        {cocok.length === 0 ? (
          <SaringKosong
            pesan={kata ? `Tidak ada antrean yang cocok dengan “${kata}”` : "Tidak ada antrean dengan saringan ini"}
            onReset={() => ubah(SARING_AWAL)}
          />
        ) : (
          <AntreanTable daftar={cocok.slice(0, batas)} sekarang={sekarang} aksi={aksi} />
        )}
        {cocok.length > batas && (
          <Button variant="ghost" size="xs" className="self-center" onClick={() => setBatas(batas + PER_TAMPIL)}>
            <ChevronDown aria-hidden="true" />
            Tampilkan lagi
            <span className="text-muted-foreground tabular-nums">
              {batas} dari {cocok.length}
            </span>
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {adaSaringan(saring) && `${cocok.length} antrean ditampilkan`}
      </p>
    </>
  );
}
