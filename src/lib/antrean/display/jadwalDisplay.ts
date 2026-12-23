// Turunan jadwal dokter untuk layar ruang tunggu (murni, diuji): praktik hari ini beserta statusnya,
// lalu hari praktik berikutnya, dipotong per halaman sesuai ruang yang tersedia di layar.

import type { JadwalDisplayDTO } from "@/lib/schemas/antrean/display";

export type StatusPraktik = "berlangsung" | "akan" | "selesai";

export interface BarisPraktik {
  kunci: string;
  dokterNama: string;
  poliKode: string;
  poliNama: string;
  jamMulai: string;
  jamSelesai: string;
  /** null = bukan hari ini, jadi belum ada status berjalan. */
  status: StatusPraktik | null;
}

export interface HariPraktik {
  label: string;
  tanggal: Date;
  baris: BarisPraktik[];
}

export interface HalamanJadwal {
  kunci: string;
  hari: HariPraktik;
  baris: BarisPraktik[];
}

type JadwalPraktik = Pick<JadwalDisplayDTO, "dokter" | "poli" | "poliKode" | "slots">;

const HARI_MINGGU = 7;
const URUT: Record<StatusPraktik, number> = { berlangsung: 0, akan: 1, selesai: 2 };

function menit(jam: string): number {
  const [h, m] = jam.split(":").map(Number);
  return h * 60 + m;
}

export function statusPraktik(jamMulai: string, jamSelesai: string, sekarang: Date): StatusPraktik {
  const kini = sekarang.getHours() * 60 + sekarang.getMinutes();
  if (kini < menit(jamMulai)) return "akan";
  return kini < menit(jamSelesai) ? "berlangsung" : "selesai";
}

export const jadwalPoli = (jadwal: readonly JadwalDisplayDTO[], poli: readonly string[]): readonly JadwalDisplayDTO[] =>
  poli.length === 0 ? jadwal : jadwal.filter((j) => j.poliId !== null && poli.includes(j.poliId));

export function praktikPada(jadwal: readonly JadwalPraktik[], tanggal: Date, sekarang: Date | null): BarisPraktik[] {
  const hari = tanggal.getDay() || HARI_MINGGU;
  return jadwal
    .flatMap((d) =>
      d.slots
        .filter((s) => s.hari === hari)
        .map((s) => ({
          kunci: s.id,
          dokterNama: d.dokter,
          poliKode: d.poliKode,
          poliNama: d.poli,
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          status: sekarang ? statusPraktik(s.jamMulai, s.jamSelesai, sekarang) : null,
        })),
    )
    .toSorted(
      (a, b) =>
        (a.status ? URUT[a.status] : 0) - (b.status ? URUT[b.status] : 0) ||
        a.jamMulai.localeCompare(b.jamMulai) ||
        a.poliNama.localeCompare(b.poliNama, "id"),
    );
}

/**
 * Hari yang ditampilkan: hari ini, lalu hari praktik berikutnya bila diminta. Hari berikutnya juga
 * tetap ditampilkan bila hari ini tidak ada praktik atau semuanya sudah selesai.
 */
export function hariTampil(jadwal: readonly JadwalDisplayDTO[], sekarang: Date, denganBerikut: boolean): HariPraktik[] {
  const out: HariPraktik[] = [];
  const kini = praktikPada(jadwal, sekarang, sekarang);
  if (kini.length > 0) out.push({ label: "Hari ini", tanggal: sekarang, baris: kini });
  if (!denganBerikut && kini.some((b) => b.status !== "selesai")) return out;
  for (let n = 1; n <= 7; n += 1) {
    const tanggal = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate() + n);
    const baris = praktikPada(jadwal, tanggal, null);
    if (baris.length === 0) continue;
    out.push({ label: n === 1 ? "Besok" : "Praktik berikutnya", tanggal, baris });
    break;
  }
  return out;
}

export function halamanJadwal(hari: readonly HariPraktik[], perHalaman: number): HalamanJadwal[] {
  const n = Math.max(1, Math.floor(perHalaman));
  return hari.flatMap((h) =>
    Array.from({ length: Math.ceil(h.baris.length / n) }, (_, i) => ({
      kunci: `${h.label}-${i}`,
      hari: h,
      baris: h.baris.slice(i * n, (i + 1) * n),
    })),
  );
}
