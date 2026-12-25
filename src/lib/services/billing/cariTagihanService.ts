import { ringkasTagihan } from "@/lib/billing/ringkasTagihan";
import { MAKS_RINGKASAN, cocokStatus, type SaringanTagihan } from "@/lib/billing/saringanTagihan";
import { cariIdKunjungan, type SaringanKunjungan } from "@/lib/dal/billing/cariTagihanDal";
import type { CariTagihanQuery, RingkasanTagihanQuery } from "@/lib/schemas/billing/cariTagihan";
import type { BillingKunjunganRowDTO, RingkasanTagihanDTO } from "@/lib/schemas/billing/projection";
import { rsEndOfDay, rsStartOfDay } from "@/lib/time/rsTime";
import { billingProjectionService } from "./billingProjectionService";

const SEKALI_BACA = 100;
const MAKS_BACA = 10;

export interface HalamanTagihan {
  items: BillingKunjunganRowDTO[];
  cursor: string | null;
}

const keKunjungan = ({ dari, sampai, ...saringan }: SaringanTagihan): SaringanKunjungan => ({
  ...saringan,
  dari: (dari && rsStartOfDay(dari)) || undefined,
  sampai: (sampai && rsEndOfDay(sampai)) || undefined,
});

async function bacaTagihan(ids: string[]): Promise<BillingKunjunganRowDTO[]> {
  const baris = new Map((await billingProjectionService.listByKunjunganIds(ids)).map((b) => [b.kunjunganId, b]));
  return ids.flatMap((id) => baris.get(id) ?? []);
}

async function cari({ cursor, limit, ...query }: CariTagihanQuery): Promise<HalamanTagihan> {
  const saringan = keKunjungan(query);
  const sekaliBaca = query.status ? SEKALI_BACA : limit + 1;
  const cocok: BillingKunjunganRowDTO[] = [];
  let sesudah = cursor;

  for (let ke = 0; ke < MAKS_BACA; ke++) {
    const ids = await cariIdKunjungan(saringan, sekaliBaca, sesudah);
    cocok.push(...(await bacaTagihan(ids)).filter((b) => cocokStatus(query.status, b)));
    if (cocok.length > limit) return { items: cocok.slice(0, limit), cursor: cocok[limit - 1].kunjunganId };
    if (ids.length < sekaliBaca) return { items: cocok, cursor: null };
    sesudah = ids.at(-1);
  }
  return { items: cocok, cursor: sesudah ?? null };
}

async function ringkas({ terbesar, ...query }: RingkasanTagihanQuery): Promise<RingkasanTagihanDTO> {
  const ids = await cariIdKunjungan(keKunjungan(query), MAKS_RINGKASAN + 1);
  const terpotong = ids.length > MAKS_RINGKASAN;
  const baris = await bacaTagihan(terpotong ? ids.slice(0, MAKS_RINGKASAN) : ids);
  return ringkasTagihan(baris.filter((b) => cocokStatus(query.status, b)), { terbesar, terpotong });
}

export const cariTagihanService = { cari, ringkas };
