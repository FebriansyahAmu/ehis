import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { TombolLanjut } from "@/components/shared/daftar/TombolLanjut";
import { DaftarKosong } from "./DaftarKosong";
import { KepalaDaftar } from "./KepalaDaftar";

interface Teks {
  ikon: LucideIcon;
  judul: string;
  ket: string;
}

interface Props<T> {
  kepala: Teks;
  kosong: Teks;
  items: readonly T[] | null;
  idDari: (item: T) => string;
  galat: string | null;
  onUlang: () => void;
  lanjut?: { ada: boolean; menambah: boolean; onMuat: () => void };
  children: (item: T) => ReactNode;
}

export function DaftarPilihan<T>({ kepala, kosong, items, idDari, galat, onUlang, lanjut, children }: Props<T>) {
  const adaLagi = lanjut?.ada ?? false;
  return (
    <section aria-label={kepala.judul} className="flex flex-col gap-3">
      <KepalaDaftar {...kepala} />
      <GalatMuatan sebutan="Daftar" adaData={items !== null} galat={galat} onUlang={onUlang} />
      {!items && !galat && <KerangkaDaftar baris={4} tinggi="h-17" />}
      {items?.length === 0 && !adaLagi && <DaftarKosong {...kosong} />}
      {items && items.length > 0 && (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={idDari(item)}>{children(item)}</li>
          ))}
        </ul>
      )}
      {items && lanjut && adaLagi && (
        <TombolLanjut kosong={items.length === 0} menambah={lanjut.menambah} onMuat={lanjut.onMuat} />
      )}
    </section>
  );
}
