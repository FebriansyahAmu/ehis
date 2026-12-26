import { useRiwayatOrder } from "@/components/shared/medical-records/order/useRiwayatOrder";
import { listResep } from "@/lib/api/resep/resep";

export const useResepKunjungan = (kunjunganId: string, versi: number) => useRiwayatOrder(kunjunganId, versi, listResep);

export type ResepKunjungan = ReturnType<typeof useResepKunjungan>;
