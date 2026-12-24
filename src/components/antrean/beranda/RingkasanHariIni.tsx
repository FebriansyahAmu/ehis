import { useMemo } from "react";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { alurPasien, jumlahSumber } from "@/lib/antrean/beranda/alurPasien";
import { loketHariIni } from "@/lib/antrean/beranda/loketHariIni";
import { penunggu } from "@/lib/antrean/beranda/menunggu";
import { perluPerhatian, type SumberPerhatian } from "@/lib/antrean/beranda/perhatian";
import { poliHariIni } from "@/lib/antrean/beranda/poliHariIni";
import { ringkasMonitor, tungguSampaiPoli } from "@/lib/antrean/monitoring/monitoring";
import { cn } from "@/lib/ui/utils";
import { useSekarang } from "../board/boardShared";
import type { Papan } from "../board/usePapanAntrean";
import { KartuAlur } from "./KartuAlur";
import { KartuLoket } from "./KartuLoket";
import { KartuMenunggu } from "./KartuMenunggu";
import { KartuPerhatian } from "./KartuPerhatian";
import { KartuPoli } from "./KartuPoli";
import { MenuAntrean } from "./MenuAntrean";

export const BARIS_ATAS = "grid gap-4 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]";
export const BARIS_BAWAH = "grid items-start gap-4";
export const DUA_KOLOM = "@4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";

export interface IzinBeranda {
  loket: boolean;
  pengaturan: boolean;
  kiriman: boolean;
}

export interface JadwalBeranda {
  data: JadwalDokterDTO[] | null;
  galat: string | null;
  muat: () => Promise<void>;
}

function infoLoket({ pos }: Papan): string {
  const loket = pos.flatMap((p) => p.loket);
  return `${loket.filter((l) => l.terimaNomor).length} dari ${loket.length} loket menerima nomor`;
}

interface Props {
  papan: Papan;
  jadwal: JadwalBeranda;
  izin: IzinBeranda;
  belumSelesai: SumberPerhatian["belumSelesai"];
}

export function RingkasanHariIni({ papan, jadwal, izin, belumSelesai }: Props) {
  const sekarang = useSekarang();
  const daftar = useMemo(() => [...papan.antrean.values()], [papan.antrean]);
  const { kepatuhan } = ringkasMonitor(daftar);
  const lihatLoket = izin.loket && izin.pengaturan;

  return (
    <div className="@container flex flex-col gap-4">
      <div className={BARIS_ATAS}>
        <KartuMenunggu menunggu={penunggu(daftar, sekarang)} />
        <KartuPerhatian
          daftar={perluPerhatian({
            daftar,
            pos: izin.pengaturan ? papan.pos : null,
            sesi: izin.loket ? papan.sesi : null,
            belumSelesai,
            lihatKiriman: izin.kiriman,
            sekarang,
          })}
        />
      </div>
      <KartuAlur alur={alurPasien(daftar)} sumber={jumlahSumber(daftar)} tungguPoli={tungguSampaiPoli(daftar)} />
      <div className={cn(BARIS_BAWAH, lihatLoket && DUA_KOLOM)}>
        <KartuPoli
          daftar={poliHariIni(daftar, jadwal.data, new Date(sekarang))}
          galat={jadwal.galat}
          bisaAtur={izin.pengaturan}
          onUlang={() => void jadwal.muat()}
        />
        {lihatLoket && <KartuLoket data={loketHariIni(daftar, papan.pos, papan.sesi, sekarang)} />}
      </div>
      <MenuAntrean
        info={{
          "/ehis-antrian/monitoring": kepatuhan === null ? undefined : `${kepatuhan}% task diterima BPJS`,
          "/ehis-antrian/pengaturan": izin.pengaturan ? infoLoket(papan) : undefined,
        }}
      />
    </div>
  );
}
