const JAM_MS = 3_600_000;

export interface PutusanTambahan {
  izin: "boleh" | "alasan" | "tolak";
  sebab: string | null;
}

export interface TesTambahan {
  spesimen: string | null | undefined;
  batasJam: number | null;
}

export interface SampelAda {
  diterimaAt: Date;
  spesimen: readonly (string | null | undefined)[];
}

const wadah = (spesimen: string | null | undefined): string[] =>
  (spesimen ?? "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .split("/")
    .map((s) => s.replace(/\d.*$/, "").trim())
    .filter(Boolean);

export function spesimenSama(a: string | null | undefined, b: string | null | undefined): boolean {
  const milikB = wadah(b);
  return wadah(a).some((s) => milikB.includes(s));
}

export function tulisUmur(jam: number): string {
  if (jam < 1) return `${Math.max(0, Math.floor(jam * 60))} menit`;
  return jam < 48 ? `${Math.floor(jam)} jam` : `${Math.floor(jam / 24)} hari`;
}

export function putusanTambahan({ spesimen, batasJam }: TesTambahan, sampel: SampelAda, kini: Date): PutusanTambahan {
  const umur = (kini.getTime() - sampel.diterimaAt.getTime()) / JAM_MS;
  if (batasJam === 0) return { izin: "tolak", sebab: "Selalu perlu sampel baru" };
  if (batasJam !== null && umur > batasJam) {
    return { izin: "tolak", sebab: `Sampel sudah ${tulisUmur(umur)}, batasnya ${batasJam} jam. Perlu sampel baru.` };
  }
  if (!sampel.spesimen.some((s) => spesimenSama(spesimen, s))) {
    return { izin: "alasan", sebab: spesimen ? `Memakai ${spesimen}, beda dengan sampel yang ada` : "Jenis sampelnya belum diisi di Katalog Lab" };
  }
  return batasJam === null
    ? { izin: "alasan", sebab: "Batas umur sampelnya belum diatur di Katalog Lab" }
    : { izin: "boleh", sebab: null };
}
