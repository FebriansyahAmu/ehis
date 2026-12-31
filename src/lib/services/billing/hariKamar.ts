import * as billingReadDal from "@/lib/dal/billing/billingReadDal";
import * as bedAllocationDal from "@/lib/dal/bedAllocationDal";
import * as mutasiDal from "@/lib/dal/mutasiDal";
import * as spriDal from "@/lib/dal/spri/spriDal";
import { akhirRawat } from "@/lib/kunjungan/akhirRawat";
import { hariRawatRangkaian, kelompokkanMutasi, type HariRawat, type KunjunganRawat, type RangkaianRawat } from "@/lib/services/segmenRawat";

export interface KunjunganKamar extends KunjunganRawat {
  unit: string;
}

type TautanSpri = Awaited<ReturnType<typeof spriDal.listTautan>>[number];

export function rangkaiKunjungan(
  { id, unit }: KunjunganKamar,
  tautan: readonly TautanSpri[],
  kunjungan: ReadonlyMap<string, KunjunganKamar>,
): RangkaianRawat {
  const ambil = (cari: string | null | undefined, unitnya: string) => {
    const k = cari ? kunjungan.get(cari) : undefined;
    return k?.unit === unitnya ? k : null;
  };
  if (unit === "RawatInap") {
    const asal = tautan.find((t) => t.riKunjunganId === id);
    return { igd: ambil(asal?.kunjunganId, "IGD"), rawatInap: ambil(id, unit) };
  }
  const milikIgd = tautan.filter((t) => t.kunjunganId === id);
  const rawatInap = milikIgd.map((t) => ambil(t.riKunjunganId, "RawatInap")).find(Boolean) ?? null;
  return { igd: ambil(id, "IGD"), rawatInap, menungguAdmisi: milikIgd.some((t) => t.status !== "Dikonsumsi") };
}

export async function muatHariKamar(daftar: readonly KunjunganKamar[], kini: Date = new Date()): Promise<Map<string, HariRawat[]>> {
  const berkamar = daftar.filter(({ unit }) => unit === "IGD" || unit === "RawatInap");
  if (berkamar.length === 0) return new Map();

  const kunjungan = new Map(berkamar.map((k) => [k.id, k]));
  const tautan = await spriDal.listTautan([...kunjungan.keys()]);
  const pasangan = tautan.flatMap((t) => [t.kunjunganId, t.riKunjunganId]).filter((id): id is string => id !== null && !kunjungan.has(id));
  for (const k of await billingReadDal.listKunjunganKamar([...new Set(pasangan)])) kunjungan.set(k.id, k);

  const [daftarMutasi, akhirBed] = await Promise.all([
    mutasiDal.listSelesaiByKunjunganIds([...kunjungan.keys()]),
    bedAllocationDal.listAkhirBedIgd([...kunjungan.keys()], kini),
  ]);
  for (const [id, k] of kunjungan) kunjungan.set(id, { ...k, selesaiAt: akhirRawat(k.selesaiAt, akhirBed.get(id)) });
  const mutasi = kelompokkanMutasi(daftarMutasi);
  return new Map(
    berkamar.map((k) => [k.id, hariRawatRangkaian(rangkaiKunjungan(k, tautan, kunjungan), mutasi, kini).get(k.id) ?? []]),
  );
}
