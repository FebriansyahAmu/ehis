import { rsDayKey, rsParts } from "@/lib/time/rsTime";
import type { CpptEntity, CpptRiwayatEntity } from "@/lib/dal/cppt/cpptDal";
import type { CpptEntryDTO, CpptIsiDTO, CpptProfesi, CpptRiwayatDTO } from "@/lib/schemas/cppt/cppt";
import { bacaIsi } from "./isiCatatan";

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const dua = (n: number) => String(n).padStart(2, "0");

function jam(d: Date): string {
  const { hour, minute } = rsParts(d);
  return `${dua(hour)}:${dua(minute)}`;
}

function tanggalJam(d: Date): string {
  const { year, month, day } = rsParts(d);
  return `${day} ${BULAN[month - 1]} ${year}, ${jam(d)}`;
}

export function keEntryDTO(c: CpptEntity): CpptEntryDTO {
  return {
    id: c.id,
    waktu: jam(c.waktuCatatan),
    tanggal: rsDayKey(c.waktuCatatan),
    profesi: c.profesi as CpptProfesi,
    penulis: c.penulis,
    ...bacaIsi(c),
    verified: c.verified ?? undefined,
    verifiedBy: c.verifiedBy ?? undefined,
    verifiedAt: c.verifiedAt ? tanggalJam(c.verifiedAt) : undefined,
    flagged: c.flagged,
    authorUserId: c.authorUserId ?? undefined,
    version: c.version,
    jumlahPerubahan: c._count.riwayat,
  };
}

export function keRiwayatDTO(r: CpptRiwayatEntity): CpptRiwayatDTO {
  return {
    versi: r.versi,
    isi: r.isi as unknown as CpptIsiDTO,
    diubahOleh: r.diubahNama,
    diubahPada: tanggalJam(r.diubahPada),
    verifiedBy: r.verifiedBy ?? undefined,
    verifiedAt: r.verifiedAt ? tanggalJam(r.verifiedAt) : undefined,
  };
}
