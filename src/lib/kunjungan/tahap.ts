import type { KunjunganFase, KunjunganRecord } from "@/lib/data";
import type { KunjunganListItemDTO } from "@/lib/schemas/kunjungan";
import { localYmd } from "@/lib/time/localTime";

export interface TahapKunjungan {
  status: KunjunganRecord["status"];
  fase: KunjunganFase;
}

const BELUM_DITERIMA: TahapKunjungan = { status: "Aktif", fase: "BelumDiterima" };
const SELESAI: TahapKunjungan = { status: "Selesai", fase: "Selesai" };

const TAHAP: Readonly<Record<string, TahapKunjungan>> = {
  Registered: BELUM_DITERIMA,
  Queued: BELUM_DITERIMA,
  InService: { status: "Aktif", fase: "DalamPelayanan" },
  Completed: SELESAI,
  Closed: SELESAI,
  Billed: SELESAI,
  Claimed: SELESAI,
  Cancelled: { status: "Dibatalkan", fase: "Dibatalkan" },
};

function tahapBooking(hari: string, hariIni: string): TahapKunjungan {
  if (hari === hariIni) return { status: "Aktif", fase: "BelumCheckin" };
  return { status: "Booking", fase: hari > hariIni ? "Terjadwal" : "TidakDatang" };
}

export function tahapKunjungan(
  k: Pick<KunjunganListItemDTO, "status" | "statusAntrean" | "waktuKunjungan">,
  hariIni: string,
): TahapKunjungan {
  if (k.status === "Registered" && k.statusAntrean === "Booked") return tahapBooking(localYmd(k.waktuKunjungan), hariIni);
  return TAHAP[k.status] ?? BELUM_DITERIMA;
}
