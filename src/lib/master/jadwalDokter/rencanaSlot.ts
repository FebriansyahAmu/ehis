import { slotBentrok, type JamSlot } from "@/lib/antrean/aturan/jadwal";

type Tersimpan = JamSlot & { id: string };
type Diminta = JamSlot & { id?: string };

export interface RencanaSlot<T> {
  hapus: string[];
  simpan: (T & { id: string })[];
  tambah: T[];
}

const beririsan = (a: JamSlot, b: JamSlot): boolean => slotBentrok<JamSlot>([a, b]) !== null;

export function rencanaSlot<T extends Diminta>(
  hidup: readonly Tersimpan[],
  terhapus: readonly Tersimpan[],
  diminta: readonly T[],
): RencanaSlot<T> {
  const hariLama = new Map(hidup.map((s) => [s.id, s.hari]));
  const tetap = (s: T): s is T & { id: string } => s.id !== undefined && hariLama.get(s.id) === s.hari;
  const simpan = diminta.filter(tetap);
  const terpakai = new Set(simpan.map((s) => s.id));
  const tambah: T[] = [];

  for (const s of diminta.filter((d) => !tetap(d))) {
    const pulih = [...hidup, ...terhapus].find((t) => !terpakai.has(t.id) && beririsan(t, s));
    if (pulih) {
      terpakai.add(pulih.id);
      simpan.push({ ...s, id: pulih.id });
    } else {
      tambah.push(s);
    }
  }
  return { hapus: hidup.filter((s) => !terpakai.has(s.id)).map((s) => s.id), simpan, tambah };
}
