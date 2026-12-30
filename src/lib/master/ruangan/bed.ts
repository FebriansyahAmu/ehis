import { tempatObat } from "@/lib/ruangan/tempatObat";

interface IsiBed {
  id?: string;
  nama: string;
  kode: string;
  status: string;
}

interface IsiRuangan {
  locationType: string;
  kapasitas: number;
  beds: readonly { kode: string }[];
}

export function galatBed({ locationType, kapasitas, beds }: IsiRuangan): Record<string, string> {
  if (beds.length > 0 && tempatObat(locationType)) {
    return { locationType: "Tempat simpan obat tidak punya bed. Hapus atau pindahkan bednya dulu." };
  }
  const galat: Record<string, string> = {};
  if (beds.length > kapasitas) galat.kapasitas = `Ruangan ini punya ${beds.length} bed, jadi kapasitasnya paling sedikit ${beds.length}.`;
  const terpakai = new Set<string>();
  beds.forEach(({ kode }, i) => {
    if (kode && terpakai.has(kode)) galat[`beds.${i}.kode`] = `Kode ${kode} sudah dipakai bed lain di daftar ini.`;
    terpakai.add(kode);
  });
  return galat;
}

export function bedaBed<L extends IsiBed & { id: string }, B extends IsiBed>(tersimpan: readonly L[], isian: readonly B[]) {
  const asal = new Map(tersimpan.map((b) => [b.id, b]));
  const dipertahankan = new Set(isian.map((b) => b.id));
  const lama = isian.flatMap((b) => (b.id ? [{ ...b, id: b.id, asal: asal.get(b.id) }] : []));

  return {
    asing: lama.filter((b) => !b.asal),
    baru: isian.filter((b) => !b.id),
    diubah: lama.filter((b) => b.asal && (b.nama !== b.asal.nama || b.kode !== b.asal.kode || b.status !== b.asal.status)),
    gantiKode: lama.filter((b) => b.asal && b.kode !== b.asal.kode).map((b) => b.id),
    dihapus: tersimpan.filter((b) => !dipertahankan.has(b.id)),
  };
}
