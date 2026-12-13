// API Gizi & Nutrisi (browser) — tab RI. Tipe DI-REUSE dari schema server.
// Endpoint: /api/v1/kunjungan/:id/gizi (GET agregat) · /instruksi (POST) · /instruksi/:itemId/hentikan
//           (POST) · /asuhan (POST) · /asupan (POST · DELETE ?tanggal=&waktu=).

import { api } from "@/lib/api/client";
import type {
  InstruksiDietInput, AsuhanGiziInput, AsupanInput, GiziNutrisiDTO, InstruksiDietDTO, AsuhanGiziDTO, AsupanDTO,
} from "@/lib/schemas/gizi/giziNutrisi";
import type { WaktuMakan } from "@/lib/gizi/katalogGizi";

export type { InstruksiDietInput, AsuhanGiziInput, AsupanInput, GiziNutrisiDTO, InstruksiDietDTO, AsuhanGiziDTO, AsupanDTO };

const base = (k: string) => `/kunjungan/${encodeURIComponent(k)}/gizi`;

export async function getGiziNutrisi(kunjunganId: string, signal?: AbortSignal): Promise<GiziNutrisiDTO> {
  const { data } = await api.get<GiziNutrisiDTO>(base(kunjunganId), { signal });
  return data;
}

export async function buatInstruksiDiet(kunjunganId: string, input: InstruksiDietInput): Promise<InstruksiDietDTO> {
  const { data } = await api.post<InstruksiDietDTO>(`${base(kunjunganId)}/instruksi`, input);
  return data;
}

export async function hentikanInstruksiDiet(kunjunganId: string, itemId: string, alasan: string): Promise<InstruksiDietDTO> {
  const { data } = await api.post<InstruksiDietDTO>(`${base(kunjunganId)}/instruksi/${encodeURIComponent(itemId)}/hentikan`, { alasan });
  return data;
}

export async function tambahAsuhanGizi(kunjunganId: string, input: AsuhanGiziInput): Promise<AsuhanGiziDTO> {
  const { data } = await api.post<AsuhanGiziDTO>(`${base(kunjunganId)}/asuhan`, input);
  return data;
}

export async function catatAsupan(kunjunganId: string, input: AsupanInput): Promise<AsupanDTO> {
  const { data } = await api.post<AsupanDTO>(`${base(kunjunganId)}/asupan`, input);
  return data;
}

export async function hapusAsupan(kunjunganId: string, tanggal: string, waktu: WaktuMakan): Promise<void> {
  const q = new URLSearchParams({ tanggal, waktu });
  await api.del(`${base(kunjunganId)}/asupan?${q}`);
}
