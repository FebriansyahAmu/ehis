import { Button } from "@/components/ui/button";
import { TOMBOL } from "./Layar";
import { Beranda, type PilihanAwal } from "./layar/Beranda";
import { LayarBooking } from "./layar/Booking";
import { CariPasien } from "./layar/CariPasien";
import { LayarPasienBaru } from "./layar/PasienBaru";
import { PeriksaBooking } from "./layar/PeriksaBooking";
import { PeriksaRencana } from "./layar/PeriksaRencana";
import { LayarTiket } from "./layar/LayarTiket";
import { LayarTujuan } from "./layar/Tujuan";
import { keRencana } from "./apmState";
import type { Anjungan } from "./useAnjungan";

interface Props {
  anjungan: Anjungan;
  onMulai: (layar: PilihanAwal) => void;
  onUlang: () => void;
}

export function LayarAktif({ anjungan, onMulai, onUlang }: Props) {
  const { s, kirim } = anjungan;
  const { pasien, rencana, booking, kesiapan } = s;
  const takDitemukan = s.galat?.takDitemukan ?? false;
  const onKembali = () => kirim({ type: "mundur" });

  switch (s.layar) {
    case "beranda":
      return <Beranda onPilih={onMulai} />;

    case "cari":
      return (
        <CariPasien
          isian={s.isian}
          utama="Lanjut"
          onIsi={(isian) => kirim({ type: "isi", isian })}
          onCari={anjungan.cariPasien}
          onKembali={onKembali}
        >
          {takDitemukan && (
            <Button type="button" variant="outline" className={TOMBOL} onClick={anjungan.bukaPasienBaru}>
              Saya belum pernah berobat di sini
            </Button>
          )}
        </CariPasien>
      );

    case "tujuan": {
      if (!pasien || !rencana) return null;
      const pilih = (slotId: string) =>
        kirim({ type: "ke", layar: "periksa", ubah: { rencana: { ...rencana, slotId } } });
      return (
        <LayarTujuan
          jadwal={pasien.jadwal}
          rencana={rencana}
          onPilih={pilih}
          onLoket={() => anjungan.ambilNomorLama(pasien.identitas, null, rencana.caraBayar)}
          onKembali={onKembali}
          onMulaiLagi={onUlang}
        />
      );
    }

    case "periksa": {
      if (booking) {
        return (
          <PeriksaBooking
            tiket={booking}
            dariKode={s.riwayat.includes("booking")}
            onCheckin={() => anjungan.checkin(booking.kodebooking)}
            onKembali={onKembali}
          />
        );
      }
      if (!pasien || !rencana) return null;
      return (
        <PeriksaRencana
          pasien={pasien}
          rencana={rencana}
          onPenjamin={(caraBayar) => kirim({ type: "ubah", rencana: { ...rencana, caraBayar } })}
          onUbahTujuan={() => kirim({ type: "ke", layar: "tujuan" })}
          onAmbil={(slotId) => anjungan.ambilNomorLama(pasien.identitas, slotId, rencana.caraBayar)}
          onKembali={onKembali}
          onMulaiLagi={onUlang}
        />
      );
    }

    case "baru":
      return (
        kesiapan && (
          <LayarPasienBaru
            kesiapan={kesiapan}
            onAmbil={(caraBayar, prioritas) => anjungan.ambilNomorBaru(kesiapan.permintaanId, caraBayar, prioritas)}
            onKembali={onKembali}
          />
        )
      );

    case "booking":
      return (
        <LayarBooking
          kode={s.isian.kode}
          takDitemukan={takDitemukan}
          onIsi={(kode) => kirim({ type: "isi", isian: { kode } })}
          onPeriksa={anjungan.periksaKode}
          onKembali={onKembali}
        />
      );

    case "tiket":
      return (
        s.tiket && (
          <LayarTiket tiket={s.tiket} onPoliLain={() => kirim(keRencana({ rencana }))} onSelesai={onUlang} />
        )
      );
  }
}
