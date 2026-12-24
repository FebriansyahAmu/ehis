import { arahanTiket, labelNomor, perkiraanLayan, rincianTiket, type BarisRincian } from "@/lib/antrean/apm/tiket";
import { fmtJam } from "../../board/boardShared";
import { useWaktu } from "../../display/displayShared";
import type { Tiket } from "../apmState";
import { LayarNomor, PosisiAntre } from "../LayarNomor";

const JUDUL: Record<Tiket["asal"], string> = {
  ambil: "Nomor antrean Anda sudah terbit",
  checkin: "Check-in berhasil",
  ulang: "Anda sudah punya nomor antrean",
};

export function LayarTiket({ tiket: { data, asal }, onSelesai }: { tiket: Tiket; onSelesai: () => void }) {
  const kini = useWaktu(60_000)?.getTime() ?? 0;
  const perkiraan = perkiraanLayan(data.estimasiAt, kini);
  const jamLayan = perkiraan === null ? null : fmtJam(perkiraan);
  const tambahanStruk: BarisRincian[] = jamLayan ? [["Perkiraan dilayani", jamLayan]] : [];

  return (
    <LayarNomor
      judul={JUDUL[asal]}
      label={labelNomor(data)}
      nomor={data.nomor}
      baru={asal !== "ulang"}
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
      arahan={arahanTiket(data)}
      onSelesai={onSelesai}
    />
  );
}
