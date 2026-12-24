import { CircleCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { rincianTiket } from "@/lib/antrean/apm/tiket";
import type { TiketDTO } from "@/lib/schemas/antrean/anjungan";
import { Layar } from "../Layar";
import { RincianNomor } from "../RincianNomor";

const TEKS = {
  kode: {
    judul: "Ini antrean Anda?",
    ket: "Bila bukan milik Anda, tekan Kembali dan masukkan kode yang benar.",
  },
  pasien: {
    judul: "Anda sudah booking untuk hari ini",
    ket: "Tidak perlu mengambil nomor baru, cukup check-in. Bila ada yang salah, minta petugas loket mengubahnya.",
  },
};

interface Props {
  tiket: TiketDTO;
  dariKode: boolean;
  onCheckin: () => void;
  onKembali: () => void;
}

export function PeriksaBooking({ tiket, dariKode, onCheckin, onKembali }: Props) {
  return (
    <Layar
      {...TEKS[dariKode ? "kode" : "pasien"]}
      onKembali={onKembali}
      utama={{ label: "Ya, check-in sekarang", ikon: <CircleCheck aria-hidden />, onTekan: onCheckin }}
    >
      <Card className="rounded-3xl py-7 shadow-xs">
        <CardContent className="grid items-center gap-6 px-7 @2xl:grid-cols-[auto_1fr] @2xl:gap-10">
          <div>
            <p className="text-base text-muted-foreground">Nomor antrean</p>
            <p className="text-6xl leading-tight font-semibold tracking-tight tabular-nums">{tiket.nomor}</p>
          </div>
          <div className="border-border @2xl:border-l @2xl:pl-10">
            <RincianNomor baris={rincianTiket(tiket)} />
          </div>
        </CardContent>
      </Card>
    </Layar>
  );
}
