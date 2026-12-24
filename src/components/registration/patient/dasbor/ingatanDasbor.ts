import type { JadwalKontrolDTO } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import type { SpriDTO } from "@/lib/api/spri/spri";
import type { BillingRecord, KunjunganRecord, PatientMaster } from "@/lib/data";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { MAKS_TAB } from "@/lib/tab-kerja/aturanTab";

const SEBUTAN_PER_PASIEN = 2;
const MAKS_DOKTER = 200;
const umurMs = 10 * 60_000;

export const SEMUA = "semua";

export const ingatanPasien = makeIngatan<PatientMaster>({ maks: MAKS_TAB * SEBUTAN_PER_PASIEN, umurMs });
export const ingatanRiwayat = makeIngatan<KunjunganRecord[] | null>({ maks: MAKS_TAB, umurMs });
export const ingatanTagihan = makeIngatan<BillingRecord[] | null>({ maks: MAKS_TAB, umurMs });
export const ingatanJadwal = makeIngatan<JadwalKontrolDTO[] | null>({ maks: MAKS_TAB, umurMs });
export const ingatanSpri = makeIngatan<Record<string, SpriDTO>>({ maks: 1, umurMs });
export const ingatanRuangan = makeIngatan<Record<string, string>>({ maks: 1, umurMs });
export const ingatanDokter = makeIngatan<string>({ maks: MAKS_DOKTER, umurMs });
