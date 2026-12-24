import { PencilLine, TriangleAlert } from "lucide-react";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Button } from "@/components/ui/button";
import { halanganDaftar, type Kelengkapan } from "@/lib/pasien/kelengkapan";
import { cn } from "@/lib/ui/utils";
import { Catatan } from "../kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { UNIT_API, type UnitDaftar } from "./modals/daftar-kunjungan/config";

interface Props {
  id?: string;
  unit: readonly UnitDaftar[];
  kelengkapan: Kelengkapan | undefined;
  ditolak?: boolean;
  onLengkapi?: () => void;
}

export function CatatanKelengkapan({ id, unit, kelengkapan, ditolak = false, onLengkapi }: Props) {
  if (!kelengkapan) return null;
  const terhalang = unit.filter((u) => halanganDaftar(UNIT_API[u], kelengkapan) !== null);
  if (terhalang.length === 0) return null;

  return (
    <div id={id} tabIndex={id ? -1 : undefined} className="outline-none">
      <Catatan
        nada={ditolak ? "rose" : "amber"}
        ikon={TriangleAlert}
        peran={ditolak ? "alert" : undefined}
        judul={halanganDaftar(UNIT_API[terhalang[0]], kelengkapan)}
        aksi={
          onLengkapi && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              className={cn(SENTUH, "shrink-0 bg-white")}
              onClick={onLengkapi}
            >
              <PencilLine aria-hidden="true" />
              Lengkapi data
            </Button>
          )
        }
      >
        {terhalang.join(" dan ")} baru bisa didaftarkan setelah data ini diisi.
      </Catatan>
    </div>
  );
}
