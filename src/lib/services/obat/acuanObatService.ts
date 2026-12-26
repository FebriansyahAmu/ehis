import * as defaultDal from "@/lib/dal/master/acuanObatDal";
import type { Tx } from "@/lib/db/prisma";
import { namaObatResep } from "@/lib/resep/namaObat";

export interface AcuanObat {
  id: string;
  satuan: string | null;
  kelompok: string;
  golongan: string | null;
  formularium: boolean;
  lasa: boolean;
  mirip: string[];
  dosisGinjal: string | null;
  zatAktif: string[];
}

type BarisAcuan = Awaited<ReturnType<typeof defaultDal.listAcuan>>[number];
type BarisMirip = Awaited<ReturnType<typeof defaultDal.listMirip>>[number];

function kodeZatAktif(kfa: unknown): string[] {
  const daftar = (kfa as { zatAktif?: unknown } | null)?.zatAktif;
  if (!Array.isArray(daftar)) return [];
  return daftar.map((z) => (z as { kode?: unknown } | null)?.kode).filter((k): k is string => typeof k === "string" && k !== "");
}

function namaMirip({ id, lasaPairIds }: BarisAcuan, calon: readonly BarisMirip[]): string[] {
  const mirip = calon.filter((c) => c.id !== id && (lasaPairIds.includes(c.id) || c.lasaPairIds.includes(id)));
  return [...new Set(mirip.map(namaObatResep))].sort((a, b) => a.localeCompare(b, "id"));
}

export function makeAcuanObatService({ dal = defaultDal }: { dal?: typeof defaultDal } = {}) {
  async function peta(kodeObat: readonly string[], tx?: Tx): Promise<Map<string, AcuanObat>> {
    const kode = [...new Set(kodeObat.filter(Boolean))];
    if (kode.length === 0) return new Map();
    const obat = await dal.listAcuan(kode, tx);
    const calon = await dal.listMirip(obat.map((o) => o.id), obat.flatMap((o) => o.lasaPairIds), tx);
    return new Map(obat.map((o) => {
      const mirip = namaMirip(o, calon);
      return [o.kode, {
        id: o.id,
        satuan: o.satuanTerkecil,
        kelompok: o.kategori,
        golongan: o.golongan,
        formularium: o.isFormularium,
        lasa: o.isLASA || mirip.length > 0,
        mirip,
        dosisGinjal: o.dosisGinjal,
        zatAktif: kodeZatAktif(o.kfa),
      }];
    }));
  }

  return { peta };
}

export const acuanObatService = makeAcuanObatService();
