import type { ReactNode } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";
import { Catatan } from "../../kecelakaan/kecelakaanShared";
import type { Tolak } from "./isianSep";
import { MEDAN_TOLAK } from "./terbitSepTypes";

export function PesanSepDitolak({
  tolak, sibuk, labelTanpaSep, children, onTanpaSep, onPerbaiki,
}: {
  tolak: Tolak;
  sibuk: boolean;
  labelTanpaSep: string;
  children: ReactNode;
  onTanpaSep: () => void;
  onPerbaiki: () => void;
}) {
  const medan = tolak.field ? MEDAN_TOLAK[tolak.field]?.label : undefined;

  return (
    <Catatan
      nada="amber"
      ikon={TriangleAlert}
      peran="alert"
      className="mb-3"
      judul={`SEP ditolak BPJS · kode ${tolak.code}`}
      aksi={
        <div className="flex shrink-0 flex-col gap-1">
          <Button type="button" size="xs" variant="outline" onClick={onTanpaSep} disabled={sibuk} className={cn(SENTUH, "bg-white")}>
            {labelTanpaSep}
          </Button>
          <Button type="button" size="xs" variant="ghost" onClick={onPerbaiki} disabled={sibuk} className={SENTUH}>
            Perbaiki dulu
          </Button>
        </div>
      }
    >
      {tolak.message}
      {medan && <>. Periksa <span className="font-semibold">{medan}</span></>}. {children}
    </Catatan>
  );
}

export function PesanGagalKirim({
  judul, pesan, sibuk, onUlang,
}: {
  judul: string;
  pesan: string;
  sibuk: boolean;
  onUlang?: () => void;
}) {
  return (
    <Catatan
      nada="rose"
      ikon={TriangleAlert}
      peran="alert"
      className="mb-3"
      judul={judul}
      aksi={
        onUlang && (
          <Button type="button" size="xs" variant="outline" onClick={onUlang} disabled={sibuk} className={cn(SENTUH, "shrink-0 bg-white")}>
            <RotateCcw aria-hidden="true" />
            Coba lagi
          </Button>
        )
      }
    >
      {pesan}
    </Catatan>
  );
}
