import { useEffect, useId, useRef } from "react";
import type { WilayahAnakDTO } from "@/lib/api/wilayah";
import { kelompokkanWilayah } from "@/lib/master/wilayah/jenis";
import { cn } from "@/lib/ui/utils";
import { useFokusButir } from "../useFokusButir";
import { ButirWilayah } from "./ButirWilayah";

interface Props {
  label: string;
  daftar: readonly WilayahAnakDTO[];
  terpilih: string;
  dibuka: string;
  jalurRs: readonly string[];
  terdalam: boolean;
  onPilih: (kode: string) => void;
}

const KELOMPOK_UTUH = 12;

function tampilkanDiTengah(wadah: HTMLElement) {
  const butir = wadah.querySelector("[aria-selected='true']");
  if (!butir) return;
  const batas = wadah.getBoundingClientRect();
  const letak = butir.getBoundingClientRect();
  if (letak.top >= batas.top && letak.bottom <= batas.bottom) return;
  wadah.scrollTop += letak.top - batas.top - (batas.height - letak.height) / 2;
}

export function DaftarWilayah({ label, daftar, terpilih, dibuka, jalurRs, terdalam, onPilih }: Props) {
  const id = useId();
  const wadah = useRef<HTMLDivElement>(null);
  const { perhentian, catatFokus } = useFokusButir(daftar.map(({ kode }) => kode), terpilih);

  useEffect(() => {
    if (terpilih && wadah.current) tampilkanDiTengah(wadah.current);
  }, [terpilih]);

  const keadaan = (kode: string) => {
    if (kode === dibuka) return "dibuka";
    return kode === terpilih ? "dilalui" : "biasa";
  };

  return (
    <div
      ref={wadah}
      role="listbox"
      aria-label={label}
      onFocus={catatFokus}
      className="relative scroll-py-2 p-2 [scrollbar-width:thin] @2xl:min-h-0 @2xl:flex-1 @2xl:overflow-y-auto @2xl:overscroll-y-contain"
    >
      <div className={cn(terdalam && "gap-x-3 @xl:columns-[16rem]")}>
        {kelompokkanWilayah(daftar).map((kelompok, i) => (
          <div
            key={kelompok.label}
            role="group"
            aria-labelledby={kelompok.label ? `${id}-${i}` : undefined}
            className={cn("pb-2 last:pb-0", kelompok.isi.length <= KELOMPOK_UTUH && "break-inside-avoid")}
          >
            {kelompok.label && (
              <p id={`${id}-${i}`} role="presentation" className="break-after-avoid px-2 pt-1 pb-1 text-[11px]/tight font-semibold text-emerald-800">
                {kelompok.label}
              </p>
            )}
            {kelompok.isi.map((wilayah) => (
              <ButirWilayah
                key={wilayah.kode}
                wilayah={wilayah}
                keadaan={keadaan(wilayah.kode)}
                milikRs={jalurRs.includes(wilayah.kode)}
                ringkas={!terdalam}
                bisaTab={wilayah.kode === perhentian}
                onPilih={onPilih}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
