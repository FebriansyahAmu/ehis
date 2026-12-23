import { useId } from "react";
import { KepalaKartu, UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { Catatan } from "../shared/antreanUi";
import { KeJadwalMaster } from "../shared/KeJadwalMaster";

export function JadwalHfisTab({ jadwal }: { jadwal: readonly JadwalDokterDTO[] }) {
  const id = useId();
  const dariHfis = jadwal.filter((j) => j.sumber === "HFIS").length;

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Jadwal dari HFIS"
          deskripsi="Jadwal praktik yang dilaporkan RS ke BPJS Kesehatan"
        >
          <BadgeNada tone="amber" titik>
            Belum tersambung
          </BadgeNada>
          <KeJadwalMaster label="Buka Master" />
        </KepalaKartu>
        <div className="px-4">
          <Catatan>
            Penarikan jadwal menunggu sambungan BPJS Antrean RS. Untuk sekarang jadwal diisi di Master Jadwal Dokter,
            dan perlu disamakan dengan HFIS agar antrean yang dikirim ke BPJS tidak ditolak.
          </Catatan>
        </div>
        <dl className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4">
          <UbinAngka label="Jadwal dokter" nilai={jadwal.length} />
          <UbinAngka label="Sesi praktik sepekan" nilai={jadwal.reduce((n, j) => n + j.slots.length, 0)} />
          <UbinAngka label="Diisi di Master" nilai={jadwal.length - dariHfis} />
          <UbinAngka label="Ditarik dari HFIS" nilai={dariHfis} />
        </dl>
      </section>
    </Card>
  );
}
