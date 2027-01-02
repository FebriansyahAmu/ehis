import type { Lipatan } from "@/components/shared/BagianKartu";
import { makeSimpananPerangkat, uraikanJson, useSimpananPerangkat } from "@/lib/ui/simpananPerangkat";

const TERBUKA = { buka: true };

const simpanan = makeSimpananPerangkat("ehis.pantau.perkembangan", (mentah) => ({ buka: uraikanJson(mentah).buka !== false }));

const onBuka = (buka: boolean): void => simpanan.ubah({ buka });

export const useLipatPerkembangan = (): Lipatan => ({ buka: useSimpananPerangkat(simpanan, TERBUKA).buka, onBuka });
