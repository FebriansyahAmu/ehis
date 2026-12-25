import {
  initTelaahGroup, type FarmasiOrder, type SubstitusiItem, type TelaahGroupKey,
} from "@/components/farmasi/farmasiShared";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";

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
  catatan: string;
}

export const DRAF_TELAAH = jenisDraf<IsianBerdasar<IsianTelaah>>("telaah-resep", "Telaah resep");

export const bisaDitelaah = ({ telaah, status }: FarmasiOrder): boolean =>
  !telaah && status !== "Menunggu" && status !== "Dibatalkan";

export const telaahKosong = ({ items }: FarmasiOrder): IsianTelaah => ({
  jawaban: {
    administrasi: initTelaahGroup("administrasi"),
    farmasetik: initTelaahGroup("farmasetik"),
    klinis: initTelaahGroup("klinis"),
  },
  lasa: Object.fromEntries(items.filter((i) => i.isLASA).map((i) => [i.id, false])),
  substitusi: {},
  hasil: null,
  alasan: "",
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
