import { berlakuDi } from "@/lib/master/layananUnit/berlaku";
import type { BarisLayananDTO, PerubahanLayananInput, RuanganLayananDTO } from "@/lib/schemas/master/layananUnit/matriks";

export type Peta = ReadonlyMap<string, ReadonlySet<string>>;
export type Keadaan = "semua" | "sebagian" | "kosong";

export interface HitunganSel {
  isi: number;
  total: number;
}

type Baris = Pick<BarisLayananDTO, "id" | "jenis">;
type Ruangan = Pick<RuanganLayananDTO, "id" | "tipe">;

const TANPA_RUANGAN: ReadonlySet<string> = new Set();

export const ruanganTertaut = (peta: Peta, barisId: string): ReadonlySet<string> => peta.get(barisId) ?? TANPA_RUANGAN;

const samaIsi = (himpunan: ReadonlySet<string>, ids: readonly string[]): boolean =>
  himpunan.size === ids.length && ids.every((id) => himpunan.has(id));

export function susunPeta(baris: readonly Pick<BarisLayananDTO, "id" | "ruanganIds">[], lama: Peta | null = null): Peta {
  return new Map(
    baris.map(({ id, ruanganIds }) => {
      const sebelumnya = lama?.get(id);
      return [id, sebelumnya && samaIsi(sebelumnya, ruanganIds) ? sebelumnya : new Set(ruanganIds)];
    }),
  );
}

export function terapkan(peta: Peta, { boleh, baris }: PerubahanLayananInput): Peta {
  const hasil = new Map(peta);
  for (const { id, ruanganIds } of baris) {
    const ruangan = new Set(ruanganTertaut(hasil, id));
    for (const ruanganId of ruanganIds) {
      if (boleh) ruangan.add(ruanganId);
      else ruangan.delete(ruanganId);
    }
    hasil.set(id, ruangan);
  }
  return hasil;
}

export function kebalikan({ boleh, baris }: PerubahanLayananInput, ruangan: readonly Ruangan[]): PerubahanLayananInput | null {
  const tipe = new Map(ruangan.map((r) => [r.id, r.tipe]));
  const bisaDitautkan = (jenis: Baris["jenis"], id: string) => {
    const tujuan = tipe.get(id);
    return tujuan !== undefined && berlakuDi(jenis, tujuan);
  };
  const kembali = boleh
    ? baris
    : baris
        .map((b) => ({ ...b, ruanganIds: b.ruanganIds.filter((id) => bisaDitautkan(b.jenis, id)) }))
        .filter(({ ruanganIds }) => ruanganIds.length > 0);
  return kembali.length > 0 ? { boleh: !boleh, baris: kembali } : null;
}

export function hitungSel(peta: Peta, baris: readonly Baris[], ruangan: readonly Ruangan[]): HitunganSel {
  let isi = 0;
  let total = 0;
  for (const { id, jenis } of baris) {
    const tertaut = ruanganTertaut(peta, id);
    for (const r of ruangan) {
      const terisi = tertaut.has(r.id);
      if (terisi) isi += 1;
      if (terisi || berlakuDi(jenis, r.tipe)) total += 1;
    }
  }
  return { isi, total };
}

export function keadaan({ isi, total }: HitunganSel): Keadaan {
  if (isi === 0) return "kosong";
  return isi === total ? "semua" : "sebagian";
}

export function balikkanSemua(peta: Peta, baris: readonly Baris[], ruangan: readonly Ruangan[]): PerubahanLayananInput | null {
  const boleh = keadaan(hitungSel(peta, baris, ruangan)) !== "semua";
  const berubah = baris.flatMap(({ id, jenis }) => {
    const tertaut = ruanganTertaut(peta, id);
    const ruanganIds = ruangan
      .filter((r) => (boleh ? !tertaut.has(r.id) && berlakuDi(jenis, r.tipe) : tertaut.has(r.id)))
      .map((r) => r.id);
    return ruanganIds.length > 0 ? [{ id, jenis, ruanganIds }] : [];
  });
  return berubah.length > 0 ? { boleh, baris: berubah } : null;
}
