import { namaHari } from "@/lib/antrean/aturan/hari";
import { slotBentrok, type JamSlot } from "@/lib/antrean/aturan/jadwal";
import { terbaru } from "@/lib/core/daftar";
import { hanyaUbahan } from "@/lib/core/ubahan";
import type { JadwalDokterDTO, JadwalSlotDTO } from "@/lib/schemas/master/jadwalDokter";

export interface IsianSesi {
  hari: number[];
  jamMulai: string;
  jamSelesai: string;
  kuotaJkn: string;
  kuotaNonJkn: string;
  menitPerPasien: string;
}

export type KunciSesi = keyof IsianSesi;
export type GalatSesi = Partial<Record<KunciSesi, string>>;
export type SlotBaru = Omit<JadwalSlotDTO, "id"> & { id?: string };

const MAKS_KUOTA = 500;
const MAKS_MENIT = 240;
export const URUTAN_ISIAN: readonly KunciSesi[] = [
  "hari", "jamMulai", "jamSelesai", "kuotaJkn", "kuotaNonJkn", "menitPerPasien",
];

export const sesiKosong = (hari: number[] = []): IsianSesi => ({
  hari,
  jamMulai: "",
  jamSelesai: "",
  kuotaJkn: "",
  kuotaNonJkn: "",
  menitPerPasien: "10",
});

export const isianDari = (s: JadwalSlotDTO): IsianSesi => ({
  hari: [s.hari],
  jamMulai: s.jamMulai,
  jamSelesai: s.jamSelesai,
  kuotaJkn: String(s.kuotaJkn),
  kuotaNonJkn: String(s.kuotaNonJkn),
  menitPerPasien: String(s.menitPerPasien),
});

export function rapikanJam(teks: string): string | null {
  const v = teks.trim();
  const cocok = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(v) ?? /^(\d{1,2})(\d{2})$/.exec(v);
  if (!cocok) return null;
  const [jam, menit] = [Number(cocok[1]), Number(cocok[2] ?? 0)];
  if (jam > 23 || menit > 59) return null;
  return `${String(jam).padStart(2, "0")}:${String(menit).padStart(2, "0")}`;
}

function galatIsian(isian: IsianSesi, kunci: KunciSesi): string | null {
  switch (kunci) {
    case "hari":
      return isian.hari.length === 0 ? "Pilih minimal satu hari" : null;
    case "jamMulai":
      return rapikanJam(isian.jamMulai) ? null : "Tulis jam seperti 08:00";
    case "jamSelesai": {
      const [mulai, selesai] = [rapikanJam(isian.jamMulai), rapikanJam(isian.jamSelesai)];
      if (!selesai) return "Tulis jam seperti 12:00";
      return mulai && selesai <= mulai ? "Harus sesudah jam mulai" : null;
    }
    case "kuotaJkn":
    case "kuotaNonJkn":
      return Number(isian[kunci]) > MAKS_KUOTA ? `Paling banyak ${MAKS_KUOTA}` : null;
    case "menitPerPasien": {
      const menit = Number(isian.menitPerPasien);
      return menit < 1 || menit > MAKS_MENIT ? `Isi 1 sampai ${MAKS_MENIT} menit` : null;
    }
  }
}

export function periksaSesi(isian: IsianSesi): GalatSesi {
  return Object.fromEntries(
    URUTAN_ISIAN.flatMap((kunci) => {
      const galat = galatIsian(isian, kunci);
      return galat ? [[kunci, galat]] : [];
    }),
  );
}

export function slotDari(isian: IsianSesi, id?: string): SlotBaru[] {
  return isian.hari.toSorted().map((hari) => ({
    ...(id ? { id } : {}),
    hari,
    jamMulai: rapikanJam(isian.jamMulai) ?? "",
    jamSelesai: rapikanJam(isian.jamSelesai) ?? "",
    kuotaJkn: Number(isian.kuotaJkn),
    kuotaNonJkn: Number(isian.kuotaNonJkn),
    menitPerPasien: Number(isian.menitPerPasien),
  }));
}

export const gantiSesi = (lama: readonly JadwalSlotDTO[], baru: readonly SlotBaru[], diubah?: string): SlotBaru[] => [
  ...lama.filter((s) => s.id !== diubah),
  ...baru,
];

export function terapkanIsian(
  slots: readonly JadwalSlotDTO[],
  isian: IsianSesi,
  diubah?: JadwalSlotDTO,
): SlotBaru[] {
  const sesi = slotDari(isian, diubah?.id);
  if (!diubah) return [...slots, ...sesi];
  const segar = terbaru(slots, diubah);
  const gabungan = sesi.map((s) => ({ ...segar, ...hanyaUbahan<SlotBaru>(diubah, s) }));
  return gantiSesi(slots, gabungan, diubah.id);
}

const teksSlot = (s: JamSlot) => `${namaHari(s.hari)} ${s.jamMulai}–${s.jamSelesai}`;

export function bentrokSendiri(slots: readonly SlotBaru[]): string | null {
  const bentrok = slotBentrok(slots);
  return bentrok && `${teksSlot(bentrok[0])} bertumpuk dengan ${bentrok[1].jamMulai}–${bentrok[1].jamSelesai}.`;
}

export function bentrokPoliLain(
  semua: readonly JadwalDokterDTO[],
  { dokterId, jadwalId }: { dokterId: string; jadwalId?: string },
  slots: readonly SlotBaru[],
): string | null {
  for (const j of semua) {
    if (j.dokter.id !== dokterId || j.id === jadwalId || j.status !== "Aktif") continue;
    const bentrok = j.slots.find((lain) => slots.some((s) => slotBentrok<JamSlot>([lain, s])));
    if (bentrok) return `Dokter ini juga praktik di ${j.poli.nama}, ${teksSlot(bentrok)}.`;
  }
  return null;
}

const menitDari = (jam: string) => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3));

export function dayaTampung(isian: IsianSesi): { pasien: number; kuota: number } | null {
  const [mulai, selesai] = [rapikanJam(isian.jamMulai), rapikanJam(isian.jamSelesai)];
  const menit = Number(isian.menitPerPasien);
  if (!mulai || !selesai || selesai <= mulai || menit < 1) return null;
  return {
    pasien: Math.floor((menitDari(selesai) - menitDari(mulai)) / menit),
    kuota: Number(isian.kuotaJkn) + Number(isian.kuotaNonJkn),
  };
}
