import type { AnyNode, BedSubRecord, OrganizationNode } from "@/components/master/ruangan/ruanganShared";
import { pasangPerubahan, type IsianBerdasar, type KelompokMedan } from "@/lib/draf/gabungIsian";
import { daftarDraf, jenisDraf } from "@/lib/draf/simpananDraf";

export const DRAF_NODE = jenisDraf<IsianBerdasar<AnyNode>>("unit-ruangan", "Unit dan ruangan");

const ALAMAT_UNIT: KelompokMedan<OrganizationNode> = [["alamat", "ikutAlamatRs"]];

export const belumTersimpan = (node: AnyNode): boolean => node.version === undefined;

export const sebutNode = (node: AnyNode): string => (node.type === "Organization" ? "Unit" : "Ruangan");

const bedSama = (a: BedSubRecord, b: BedSubRecord): boolean => a.kode === b.kode && a.name === b.name;

function gabungBed({ dasar, isian }: IsianBerdasar<BedSubRecord[]>, terbaru: BedSubRecord[]): BedSubRecord[] {
  const asal = new Map(dasar.map((b) => [b.id, b]));
  const kini = new Map(isian.map((b) => [b.id, b]));
  const bertahan = terbaru.flatMap((bed) => {
    const lama = asal.get(bed.id);
    const baru = kini.get(bed.id);
    if (!lama) return [bed];
    return baru ? [pasangPerubahan({ dasar: lama, isian: baru }, bed)] : [];
  });
  const sudahMasuk = terbaru.filter((b) => !asal.has(b.id));
  return [...bertahan, ...isian.filter((b) => !asal.has(b.id) && !sudahMasuk.some((lain) => bedSama(lain, b)))];
}

export function pasangNode({ dasar, isian }: IsianBerdasar<AnyNode>, terbaru: AnyNode): AnyNode {
  if (dasar.type === "Location" && isian.type === "Location" && terbaru.type === "Location") {
    return { ...pasangPerubahan({ dasar, isian }, terbaru), beds: gabungBed({ dasar: dasar.beds, isian: isian.beds }, terbaru.beds) };
  }
  if (dasar.type === "Organization" && isian.type === "Organization" && terbaru.type === "Organization") {
    return pasangPerubahan({ dasar, isian }, terbaru, ALAMAT_UNIT);
  }
  return terbaru;
}

export function pilahDraf(pohon: readonly AnyNode[]): { lanjutan: AnyNode[]; yatim: string[] } {
  const tersimpan = new Map(pohon.map((n) => [n.id, n]));
  const lanjutan: AnyNode[] = [];
  const yatim: string[] = [];

  for (const { kunci, subjek } of daftarDraf()) {
    const node = kunci === DRAF_NODE.kunci(subjek) && DRAF_NODE.baca(subjek)?.isi.dasar;
    if (!node) continue;
    const terbaru = belumTersimpan(node) ? tersimpan.has(node.parentId ?? "") && node : tersimpan.get(subjek);
    if (terbaru) lanjutan.push(terbaru);
    else yatim.push(subjek);
  }
  return { lanjutan, yatim };
}
