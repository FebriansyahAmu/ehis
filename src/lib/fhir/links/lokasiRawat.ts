export interface PindahRuangan {
  selesaiAt: Date | null;
  dariRuanganId: string | null;
  dariKelas: string | null;
  keRuanganId: string;
  keKelas: string | null;
}

export interface LokasiRawat {
  ruanganId: string;
  kelas: string | null;
  mulai: Date | null;
  selesai: Date | null;
}

export interface LokasiKini {
  ruanganId: string | null;
  kelas: string | null;
}

export function riwayatLokasi(kini: LokasiKini, pindah: readonly PindahRuangan[]): LokasiRawat[] {
  const urut = pindah
    .flatMap((p) => (p.selesaiAt ? [{ ...p, selesaiAt: p.selesaiAt }] : []))
    .sort((a, b) => a.selesaiAt.getTime() - b.selesaiAt.getTime());
  const [pertama] = urut;
  const asal: LokasiKini = pertama ? { ruanganId: pertama.dariRuanganId, kelas: pertama.dariKelas } : kini;
  const singgah = [
    { ...asal, mulai: null as Date | null },
    ...urut.map((p) => ({ ruanganId: p.keRuanganId, kelas: p.keKelas, mulai: p.selesaiAt })),
  ];

  const hasil: LokasiRawat[] = [];
  singgah.forEach(({ ruanganId, kelas, mulai }, i) => {
    if (!ruanganId) return;
    const selesai = singgah[i + 1]?.mulai ?? null;
    const sebelum = hasil.at(-1);
    if (sebelum?.ruanganId === ruanganId && sebelum.selesai?.getTime() === mulai?.getTime()) sebelum.selesai = selesai;
    else hasil.push({ ruanganId, kelas, mulai, selesai });
  });
  return hasil;
}

export function periodeLokasi(
  { mulai, selesai }: Pick<LokasiRawat, "mulai" | "selesai">,
  { datang, pulang }: { datang: Date; pulang: Date | null },
): { start: Date; end: Date | null } | null {
  const start = mulai && mulai > datang ? mulai : datang;
  const end = selesai && pulang ? (selesai < pulang ? selesai : pulang) : (selesai ?? pulang);
  if (end && (end < start || (selesai && end.getTime() === start.getTime()))) return null;
  return { start, end };
}
