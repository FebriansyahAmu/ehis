import { StrukAntrean } from "@/components/cetakan/strukAntrean/StrukAntrean";
import type { LebarKertas } from "@/lib/antrean/apm/aturApmStore";
import { labelNomor, rincianTiket } from "@/lib/antrean/apm/tiket";
import type { TiketDTO } from "@/lib/schemas/antrean/anjungan";
import { fmtJam } from "../board/boardShared";

interface Props {
  tiket: TiketDTO;
  tujuan: string;
  perkiraan: number | null;
  lebar: LebarKertas;
}

export function TiketCetak({ tiket, tujuan, perkiraan, lebar }: Props) {
  const rincian = [...rincianTiket(tiket), ["Kode booking", tiket.kodebooking] as const];
  if (perkiraan !== null) rincian.push(["Perkiraan dilayani", fmtJam(perkiraan)]);

  return (
    <StrukAntrean label={labelNomor(tiket)} nomor={tiket.nomor} rincian={rincian} tujuan={tujuan} lebar={lebar} />
  );
}
