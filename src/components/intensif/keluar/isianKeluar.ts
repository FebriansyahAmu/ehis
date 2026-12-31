import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { galatKeputusan, type IsiKeputusan } from "@/lib/intensif/keputusan";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import type { AlatKeluarDTO, KeluarIntensifDTO, ObatKeluarDTO, PutuskanKeluarInput } from "@/lib/schemas/intensif/keluar";

type Berjalan = Pick<KeluarIntensifDTO, "obat" | "alat">;

export interface IsianKeluar {
  obat: Readonly<Record<string, IsiKeputusan>>;
  alat: Readonly<Record<string, boolean>>;
  catatan: string;
}

export const ISIAN_KOSONG: IsianKeluar = { obat: {}, alat: {}, catatan: "" };

export const DRAF_KEPUTUSAN = jenisDraf<IsianBerdasar<IsianKeluar>>("keputusan-keluar", "Keputusan obat keluar intensif");

export const keputusanObat = ({ obat }: IsianKeluar, { id, dilanjutkan }: ObatKeluarDTO): IsiKeputusan =>
  obat[id] ?? { keputusan: dilanjutkan ? "Lanjut" : null, alasan: null, catatan: "" };

export const alatDilanjutkan = ({ alat }: IsianKeluar, { id, dilanjutkan }: AlatKeluarDTO): boolean => alat[id] ?? dilanjutkan;

export function periksaKeluar({ obat, alat }: Berjalan, isian: IsianKeluar): GalatIsian {
  const galatObat = obat.flatMap((o) => {
    const galat = galatKeputusan(keputusanObat(isian, o));
    return galat ? [[o.id, galat] as const] : [];
  });
  const galatAlat = alat.filter((a) => !alatDilanjutkan(isian, a)).map(({ id }) => [id, "Centang bila dilanjutkan. Bila tidak, hentikan dulu di menunya"] as const);
  return Object.fromEntries([...galatObat, ...galatAlat]);
}

export const bodyKeluar = ({ obat, alat }: Berjalan, isian: IsianKeluar): PutuskanKeluarInput => ({
  obat: obat.flatMap((o) => {
    const { keputusan, alasan, catatan } = keputusanObat(isian, o);
    return keputusan ? [{ id: o.id, keputusan, alasan: keputusan === "Stop" ? alasan : null, catatan: keputusan === "Lanjut" ? "" : catatan.trim() }] : [];
  }),
  alat: alat.map(({ jenis, id }) => ({ jenis, id })),
  catatan: isian.catatan.trim(),
});

const sisaBaris = (jumlah: number): string => `dan ${jumlah} lainnya, lihat daftar obat`;

export function tulisTerapi({ obat, alat }: Berjalan, maks: number): string {
  const baris = [...obat.map(({ nama, aturan }) => [nama, aturan].filter(Boolean).join(" ")), ...alat.map(({ nama }) => nama)];
  const penuh = baris.join("\n");
  if (penuh.length <= maks) return penuh;
  const muat: string[] = [];
  let panjang = sisaBaris(baris.length).length;
  for (const b of baris) {
    panjang += b.length + 1;
    if (panjang > maks) break;
    muat.push(b);
  }
  return [...muat, sisaBaris(baris.length - muat.length)].join("\n");
}
