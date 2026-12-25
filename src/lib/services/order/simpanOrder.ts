import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";
import { simpanSekali } from "@/lib/errors/unik";

interface OrderTersimpan {
  kunjunganId: string;
  authorUserId: string | null;
  status: string;
}

export function simpanOrder<T extends OrderTersimpan>(
  simpan: () => Promise<T>,
  cari: (id: string) => Promise<T | null>,
  { permintaanId, kunjunganId, actor }: { permintaanId?: string; kunjunganId: string; actor: Actor },
): Promise<T> {
  return simpanSekali(simpan, async () => {
    const order = permintaanId ? await cari(permintaanId) : null;
    if (order?.kunjunganId !== kunjunganId || order.authorUserId !== actor.userId) return null;
    if (order.status === "Dibatalkan") throw Errors.conflict("Order ini sudah dibatalkan. Kirim sekali lagi untuk membuat order baru.");
    return order;
  });
}
