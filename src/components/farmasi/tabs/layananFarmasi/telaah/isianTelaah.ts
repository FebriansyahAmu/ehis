import {
  TELAAH_GROUP_BY_KEY, initTelaahGroup,
  type FarmasiOrder, type FarmasiOrderItem, type SubstitusiItem, type TelaahGroupKey,
} from "@/components/farmasi/farmasiShared";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { BUTIR_ALERGI, tandaiAlergi } from "@/lib/resep/butirAlergi";

export type HasilTelaah = "Disetujui" | "Dikembalikan";

export interface SubstitusiDraf {
  namaGenerik: string;
  alasan: string;
}

export interface IsianTelaah {
  jawaban: Record<TelaahGroupKey, Record<string, boolean>>;
  lasa: Record<string, boolean>;
  substitusi: Record<string, SubstitusiDraf | undefined>;
  hasil: HasilTelaah | null;
  alasan: string;
  alasanAlergi: string;
  catatan: string;
}

export interface AlergiObatResep {
  itemId: string;
  namaObat: string;
  allergen: string;
  dasar: FarmasiOrderItem["alergi"][number]["dasar"];
}

export type ButirTerkunci = Readonly<Record<string, string | undefined>>;

const BUTIR_UMUR = "adm-umur-jk";
const BEBAS: ButirTerkunci = {};
const TERKUNCI_ALERGI: ButirTerkunci = {
  [BUTIR_ALERGI]: "Tidak bisa dicentang karena ada obat yang cocok dengan alergi pasien",
};

export const DRAF_TELAAH = jenisDraf<IsianBerdasar<IsianTelaah>>("telaah-resep", "Telaah resep");

export const bisaDitelaah = ({ telaah, status }: FarmasiOrder): boolean =>
  !telaah && status !== "Menunggu" && status !== "Dibatalkan";

export const alergiDiResep = ({ items }: FarmasiOrder): AlergiObatResep[] =>
  items.flatMap(({ id, namaObat, alergi }) => alergi.map((a) => ({ itemId: id, namaObat, ...a })));

export const butirTerkunci = (order: FarmasiOrder): ButirTerkunci => (alergiDiResep(order).length > 0 ? TERKUNCI_ALERGI : BEBAS);

export const jawabanBerlaku = (order: FarmasiOrder, jawaban: IsianTelaah["jawaban"]): IsianTelaah["jawaban"] =>
  (alergiDiResep(order).length > 0 ? tandaiAlergi(jawaban) : jawaban);

export const butirDinilai = (aspek: TelaahGroupKey, terkunci: ButirTerkunci) =>
  TELAAH_GROUP_BY_KEY[aspek].items.filter(({ linkId }) => !terkunci[linkId]);

export const telaahKosong = ({ items, tanggalLahir }: FarmasiOrder): IsianTelaah => ({
  jawaban: {
    administrasi: { ...initTelaahGroup("administrasi"), [BUTIR_UMUR]: !!tanggalLahir },
    farmasetik: initTelaahGroup("farmasetik"),
    klinis: initTelaahGroup("klinis"),
  },
  lasa: Object.fromEntries(items.filter((i) => i.isLASA).map((i) => [i.id, false])),
  substitusi: {},
  hasil: null,
  alasan: "",
  alasanAlergi: "",
  catatan: "",
});

export const substitusiKosong = ({ substitusi }: IsianTelaah): ReadonlySet<string> =>
  new Set(Object.entries(substitusi).filter(([, d]) => d && !d.namaGenerik.trim()).map(([id]) => id));

export function susunSubstitusi({ items }: FarmasiOrder, { substitusi }: IsianTelaah): SubstitusiItem[] {
  return items.flatMap(({ id, namaObat }) => {
    const pilihan = substitusi[id];
    const namaGenerik = pilihan?.namaGenerik.trim();
    if (!pilihan || !namaGenerik) return [];
    return [{ itemId: id, namaAsli: namaObat, namaGenerik, alasan: pilihan.alasan.trim() || undefined }];
  });
}
