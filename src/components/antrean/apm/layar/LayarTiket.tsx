import { Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { arahanTiket, labelNomor, perkiraanLayan, rincianTiket, type BarisRincian } from "@/lib/antrean/apm/tiket";
import { fmtJam } from "../../board/boardShared";
import { useWaktu } from "../../display/displayShared";
import type { Tiket } from "../apmState";
import { TOMBOL } from "../Layar";
import { LayarNomor, PosisiAntre } from "../LayarNomor";

const JUDUL: Record<Tiket["asal"], string> = {
  ambil: "Nomor antrean Anda sudah terbit",
  checkin: "Check-in berhasil",
  ulang: "Anda sudah punya nomor antrean",
  menungguObat: "Obat Anda belum diambil",
};

interface Props {
  tiket: Tiket;
  onPoliLain: () => void;
  onSelesai: () => void;
}

export function LayarTiket({ tiket: { data, asal }, onPoliLain, onSelesai }: Props) {
  const kini = useWaktu(60_000)?.getTime() ?? 0;
  const perkiraan = perkiraanLayan(data.estimasiAt, kini);
  const jamLayan = perkiraan === null ? null : fmtJam(perkiraan);
  const tambahanStruk: BarisRincian[] = jamLayan ? [["Perkiraan dilayani", jamLayan]] : [];

  return (
    <LayarNomor
      judul={JUDUL[asal]}
      label={labelNomor(data)}
      nomor={data.nomor}
      baru={asal === "ambil" || asal === "checkin"}
      catatan={
        <>
          {jamLayan && (
            <p className="mt-4 text-lg">
              Perkiraan dilayani <strong className="font-semibold tabular-nums">{jamLayan}</strong>
            </p>
          )}
          <PosisiAntre diDepan={data.diDepan} />
        </>
      }
      rincian={rincianTiket(data)}
      tambahanStruk={tambahanStruk}
      kodebooking={data.kodebooking}
      arahan={arahanTiket(data)}
      pilihanLain={
        asal === "menungguObat" && (
          <Button variant="outline" className={TOMBOL} onClick={onPoliLain}>
            <Stethoscope aria-hidden />
            Daftar ke poliklinik lain
          </Button>
        )
      }
      onSelesai={onSelesai}
    />
  );
}
