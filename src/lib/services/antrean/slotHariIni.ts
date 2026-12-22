import { hariKe, masihBuka, sisaKuota, type TerpakaiSlot } from "@/lib/antrean/aturan/jadwal";
import { hariIni, jamKini, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { hitungPerSlot } from "@/lib/dal/antrean/antreanDal";
import { listHari, type JadwalSlotEntity } from "@/lib/dal/master/jadwalDokterDal";
import type { Tx } from "@/lib/db/prisma";
import { namaTampilPegawai } from "@/lib/services/actorName";

export interface SlotTersedia {
  slot: JadwalSlotEntity;
  locationId: string;
  dokter: { id: string; nama: string };
  terpakai: TerpakaiSlot;
  sisa: TerpakaiSlot;
}

export async function terpakaiPerSlot(tanggal: string, slotIds: string[], tx?: Tx): Promise<Map<string, TerpakaiSlot>> {
  const hasil = new Map<string, TerpakaiSlot>(slotIds.map((id) => [id, { jkn: 0, nonJkn: 0 }]));
  for (const { slotId, caraBayar, jumlah } of await hitungPerSlot(tanggalDb(tanggal), slotIds, tx)) {
    const slot = slotId ? hasil.get(slotId) : undefined;
    if (slot) slot[caraBayar === "BPJS" ? "jkn" : "nonJkn"] += jumlah;
  }
  return hasil;
}

interface SaringSlot {
  locationIds?: string[];
  dokterId?: string;
}

export async function slotTanggal(tanggal: string, saring: SaringSlot = {}, tx?: Tx): Promise<SlotTersedia[]> {
  const jadwal = await listHari(hariKe(tanggal), saring, tx);
  const praktik = jadwal.flatMap((j) =>
    j.slots.map((slot) => ({
      slot,
      locationId: j.location.id,
      dokter: { id: j.dokter.id, nama: namaTampilPegawai(j.dokter.pegawai) },
    })),
  );
  const terpakai = await terpakaiPerSlot(tanggal, praktik.map((p) => p.slot.id), tx);
  return praktik
    .map((p) => {
      const pakai = terpakai.get(p.slot.id) ?? { jkn: 0, nonJkn: 0 };
      return { ...p, terpakai: pakai, sisa: sisaKuota(p.slot, pakai) };
    })
    .sort((a, b) => a.slot.jamMulai.localeCompare(b.slot.jamMulai));
}

export async function slotHariIni(kini: Date, saring?: SaringSlot, tx?: Tx): Promise<SlotTersedia[]> {
  const jam = jamKini(kini);
  return (await slotTanggal(hariIni(kini), saring, tx)).filter(({ slot }) => masihBuka(slot, jam));
}
