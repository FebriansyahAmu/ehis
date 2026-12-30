import { useId } from "react";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import type { JenisDraf } from "@/lib/draf/simpananDraf";
import { DRAF_NODE, belumTersimpan, pasangNode } from "@/lib/master/ruangan/drafNode";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import type { AnyNode } from "../ruanganShared";

export interface AksiNode {
  kirim: (node: AnyNode) => Promise<AnyNode>;
  terapkan: (asal: AnyNode, hasil: AnyNode) => void;
  batalTambah: (node: AnyNode) => void;
  hapus: (node: AnyNode) => void;
}

export function useFormNode<T extends AnyNode>(node: T, periksa: (node: T) => GalatIsian, aksi: AksiNode) {
  const id = useId();
  const { isian: form, berubah, lanjutan, ubah: ubahIsian, mulaiDari, tandaiTersimpan } = useIsianDraf(
    DRAF_NODE as unknown as JenisDraf<IsianBerdasar<T>>,
    node.id,
    node,
    { pasang: pasangNode as (isi: IsianBerdasar<T>, terbaru: T) => T },
  );
  const { galat, memproses, lupakanGalat, kirim } = useKirimIsian(id);
  const baru = belumTersimpan(node);

  function ubah(patch: Partial<T>) {
    if (memproses) return;
    ubahIsian(patch);
    lupakanGalat();
  }

  function mulaiUlang() {
    mulaiDari(node);
    lupakanGalat();
  }

  const simpan = () =>
    kirim(periksa(form), async () => {
      const hasil = await aksi.kirim(form);
      tandaiTersimpan(form, hasil as T);
      aksi.terapkan(form, hasil);
    });

  const tanda = (medan: string) => ({
    "aria-invalid": galat[medan] ? (true as const) : undefined,
    "aria-describedby": galat[medan] ? `${kunciMedan(id, medan)}-galat` : undefined,
  });

  const medan = (nama: string) => ({ id: kunciMedan(id, nama), galat: galat[nama] });

  const kaki = {
    nama: form.name,
    baru,
    berubah,
    memproses,
    galat,
    onBatal: () => (baru ? aksi.batalTambah(node) : mulaiUlang()),
  };

  return { id, form, baru, lanjutan, galat, kaki, ubah, mulaiUlang, simpan, tanda, medan };
}
