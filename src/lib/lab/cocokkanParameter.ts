export interface PerubahanParameter<T> {
  ubah: { id: string; data: T }[];
  tambah: T[];
  hapus: string[];
}

const kunciNama = (nama: string): string => nama.trim().toLowerCase();

export function cocokkanParameter<T extends { nama: string }>(
  lama: readonly { id: string; nama: string }[], baru: readonly T[],
): PerubahanParameter<T> {
  const sisa = [...lama];
  const ubah: PerubahanParameter<T>["ubah"] = [];
  const tambah: T[] = [];
  for (const data of baru) {
    const posisi = sisa.findIndex((p) => kunciNama(p.nama) === kunciNama(data.nama));
    if (posisi < 0) tambah.push(data);
    else ubah.push({ id: sisa.splice(posisi, 1)[0].id, data });
  }
  return { ubah, tambah, hapus: sisa.map((p) => p.id) };
}
