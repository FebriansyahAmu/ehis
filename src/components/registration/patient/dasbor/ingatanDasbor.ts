import type { JadwalKontrolDTO } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import type { SpriDTO } from "@/lib/api/spri/spri";
import type { BillingRecord, KunjunganRecord, PatientMaster } from "@/lib/data";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { MAKS_TAB } from "@/lib/tab-kerja/aturanTab";

const SEBUTAN_PER_PASIEN = 2;

export const ingatanPasien = makeIngatan<PatientMaster>({ maks: MAKS_TAB * SEBUTAN_PER_PASIEN });
export const ingatanRiwayat = makeIngatan<KunjunganRecord[] | null>({ maks: MAKS_TAB });
export const ingatanTagihan = makeIngatan<BillingRecord[] | null>({ maks: MAKS_TAB });
export const ingatanJadwal = makeIngatan<JadwalKontrolDTO[] | null>({ maks: MAKS_TAB });
export const ingatanSpri = makeIngatan<SpriDTO[] | null>({ maks: MAKS_TAB });
