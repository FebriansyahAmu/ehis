import type { ReactNode } from "react";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { KolomCari } from "@/components/shared/daftar/KolomCari";
import { TombolLanjut } from "@/components/shared/daftar/TombolLanjut";
import { Card } from "@/components/ui/card";
import type { DaftarHalaman } from "@/lib/daftar/halaman";
import { cn } from "@/lib/ui/utils";
import { BATAS_KATA } from "./akun/useDaftarAkun";

interface Muatan<T> {
  daftar: DaftarHalaman<T> | null;
  galat: string | null;
  sesuai: boolean;
  mencari: boolean;
  menambah: boolean;
  muat: () => unknown;
  muatLagi: () => Promise<void>;
  q: string;
  kata: string;
  kurang: boolean;
  ubahKata: (kata: string) => void;
  cariSekarang: () => void;
}

function keterangan<T>({ daftar, galat, mencari, sesuai }: Muatan<T>, sebutan: string): string {
  if (!daftar) return galat ? `Daftar ${sebutan} belum bisa dimuat` : `Memuat daftar ${sebutan}…`;
  if (mencari) return "Mencari…";
  if (!sesuai) return "Hasil belum bisa dimuat";
  return `${daftar.items.length} ${sebutan} ditampilkan${daftar.cursor ? " · masih ada lagi" : ""}`;
}

export function BingkaiDaftar<T>({ muatan, sebutan, placeholder, saringan, kosong, children }: {
  muatan: Muatan<T>;
  sebutan: string;
  placeholder: string;
  saringan?: ReactNode;
  kosong: ReactNode;
  children: (baris: readonly T[], judul: string) => ReactNode;
}) {
  const { daftar, galat, sesuai, mencari, menambah, muat, muatLagi, q, kata, kurang, ubahKata, cariSekarang } = muatan;
  const status = keterangan(muatan, sebutan);
  return (
    <div className="flex flex-col gap-3">
      <GalatMuatan sebutan={`Daftar ${sebutan}`} adaData={daftar !== null} galat={galat} onUlang={() => void muat()} />
      <Card className={KARTU}>
        <div className="flex flex-col gap-3 p-4">
          <search aria-label={`Cari dan saring ${sebutan}`} className="flex flex-col gap-2.5">
            <KolomCari
              label={`Cari ${sebutan}`}
              placeholder={placeholder}
              petunjuk={kurang ? `Ketik paling sedikit ${BATAS_KATA.min} huruf.` : "Tekan / untuk mencari dari mana saja."}
              perhatian={kurang}
              nilai={kata}
              onUbah={ubahKata}
              onCari={cariSekarang}
              mencari={mencari && q !== ""}
            />
            {saringan}
          </search>
          <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
            {status}
          </p>
          {!daftar && !galat && <KerangkaDaftar baris={7} tinggi="h-13" />}
          {daftar && (
            <div className={cn("flex flex-col gap-3 transition-opacity", !sesuai && "opacity-60")}>
              {daftar.items.length > 0 ? children(daftar.items, `Daftar ${sebutan}, ${status}`) : sesuai && kosong}
              {daftar.cursor && sesuai && <TombolLanjut kosong={false} menambah={menambah} onMuat={() => void muatLagi()} />}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
