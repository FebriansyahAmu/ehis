import { ubahPos } from "@/lib/api/antrean/pengaturan";
import { gantiSatu, setAnggota, terbaru } from "@/lib/core/daftar";
import type { PosDTO } from "@/lib/schemas/antrean/pengaturan";
import { toast } from "@/lib/ui/toastStore";
import { PilihBanyak } from "./PilihBanyak";
import type { PropsPengaturan } from "./usePengaturan";

export function DepoPos({ pos, data, kirim, boleh }: PropsPengaturan & { pos: PosDTO }) {
  const { depo } = data;

  async function ganti(id: string, pakai: boolean) {
    const sesudah = (kini: readonly PosDTO[]) => {
      const dipilih = setAnggota(terbaru(kini, pos).depo.map((d) => d.id), id, pakai);
      return depo.filter((d) => dipilih.includes(d.id));
    };
    const galat = await kirim(
      (kini) =>
        ubahPos(pos.id, {
          expectedVersion: terbaru(kini.pos, pos).version,
          depoIds: sesudah(kini.pos).map((d) => d.id),
        }),
      (lama) => ({ ...lama, pos: gantiSatu(lama.pos, pos.id, { depo: sesudah(lama.pos) }) }),
    );
    if (galat) toast.error(`${pos.nama} belum berubah`, galat);
  }

  if (depo.length < 2 && pos.depo.length === 0) return null;
  return (
    <PilihBanyak
      label="Batasi ke obat dari"
      opsi={depo.map((d) => ({ nilai: d.id, label: d.nama }))}
      dipilih={pos.depo.map((d) => d.id)}
      terkunci={!boleh.ubah}
      onGanti={(id, pakai) => void ganti(id, pakai)}
    />
  );
}
