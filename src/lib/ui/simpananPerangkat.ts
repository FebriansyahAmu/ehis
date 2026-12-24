import { useSyncExternalStore } from "react";

export interface SimpananPerangkat<T extends object> {
  baca: () => T;
  ubah: (patch: Partial<T>) => void;
  langganan: (beritahu: () => void) => () => void;
}

export function bacaTersimpan(kunci: string): string | null {
  try {
    return localStorage.getItem(kunci);
  } catch {
    return null;
  }
}

function simpan(kunci: string, isi: object): void {
  try {
    localStorage.setItem(kunci, JSON.stringify(isi));
  } catch (e) {
    console.warn(`[${kunci}] tidak tersimpan di perangkat ini:`, e);
  }
}

export function uraikanJson(mentah: string | null): Record<string, unknown> {
  try {
    const isi: unknown = JSON.parse(mentah ?? "{}");
    return isi && typeof isi === "object" ? (isi as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function makeSimpananPerangkat<T extends object>(
  kunci: string,
  uraikan: (mentah: string | null) => T,
): SimpananPerangkat<T> {
  const pendengar = new Set<() => void>();
  let isi: T | null = null;
  let mendengarTabLain = false;

  function terapkan(baru: T) {
    isi = baru;
    pendengar.forEach((beritahu) => beritahu());
  }

  function dengarkanTabLain() {
    if (mendengarTabLain) return;
    mendengarTabLain = true;
    window.addEventListener("storage", (e) => {
      if (e.key === kunci) terapkan(uraikan(e.newValue));
    });
  }

  const baca = (): T => (isi ??= uraikan(bacaTersimpan(kunci)));

  return {
    baca,
    ubah(patch) {
      const baru = { ...baca(), ...patch };
      simpan(kunci, baru);
      terapkan(baru);
    },
    langganan(beritahu) {
      dengarkanTabLain();
      pendengar.add(beritahu);
      return () => {
        pendengar.delete(beritahu);
      };
    },
  };
}

export function useSimpananPerangkat<T extends object>(simpanan: SimpananPerangkat<T>, bawaan: T): T {
  return useSyncExternalStore(simpanan.langganan, simpanan.baca, () => bawaan);
}
