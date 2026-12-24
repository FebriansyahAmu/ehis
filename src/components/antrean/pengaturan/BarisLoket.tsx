import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ubahLoket } from "@/lib/api/antrean/pengaturan";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import { pemilikHuruf } from "@/lib/antrean/pengaturan/pengaturan";
import { gantiSatu, terbaru } from "@/lib/core/daftar";
import type { LoketDTO } from "@/lib/schemas/antrean/pengaturan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";
import { UbahNama } from "./UbahNama";
import type { DataPengaturan, PropsPengaturan } from "./usePengaturan";

const versiLoket = ({ pos }: DataPengaturan, loket: LoketDTO) =>
  terbaru(
    pos.flatMap((p) => p.loket),
    loket,
  ).version;

function ketNomor({ huruf, terimaNomor }: LoketDTO): string {
  if (huruf === null) return "Memanggil nomor farmasi.";
  return terimaNomor ? `${formatNomor(huruf, 1)}, ${formatNomor(huruf, 2)}, dst.` : "Tidak menerima nomor baru.";
}

export function BarisLoket({ loket, data, kirim, boleh, onHapus }: PropsPengaturan & { loket: LoketDTO; onHapus: () => void }) {
  const { huruf, nama, terimaNomor } = loket;
  const petugas = data.sesi.find((s) => s.loket.id === loket.id)?.petugas;

  function akibatHuruf(baru: string): string | null {
    const lain = pemilikHuruf(data.pos, baru, loket.id);
    return lain && `Bertukar dengan ${lain.nama}, yang menjadi ${huruf}.`;
  }

  async function gantiTerima(terima: boolean) {
    const galat = await kirim(
      (kini) => ubahLoket(loket.id, { expectedVersion: versiLoket(kini, loket), terimaNomor: terima }),
      (lama) => ({
        ...lama,
        pos: lama.pos.map((p) => ({ ...p, loket: gantiSatu(p.loket, loket.id, { terimaNomor: terima }) })),
      }),
    );
    if (galat) toast.error(`${nama} belum berubah`, galat);
  }

  return (
    <li className={cn("rounded-lg px-2.5 py-1.5", petugas ? "bg-emerald-50" : "bg-slate-50")}>
      <UbahNama
        nilai={nama}
        label={huruf === null ? `nama ${nama}` : `nama dan huruf ${nama}`}
        huruf={huruf === null ? undefined : { nilai: huruf, akibat: akibatHuruf }}
        terkunci={!boleh.ubah}
        onSimpan={(ubahan) =>
          kirim((kini) => ubahLoket(loket.id, { ...ubahan, expectedVersion: versiLoket(kini, loket) }))
        }
        aksi={
          boleh.hapus && (
            <Button
              variant="ghost"
              size="icon-xs"
              className={cn(SENTUH, "text-muted-foreground hover:text-rose-700")}
              onClick={onHapus}
            >
              <Trash2 aria-hidden="true" />
              <span className="sr-only">Hapus {nama}</span>
            </Button>
          )
        }
      >
        <span className="flex min-w-0 items-center gap-2.5">
          {huruf !== null && (
            <span
              aria-hidden="true"
              className={cn(
                "flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-1 text-sm font-semibold",
                terimaNomor ? "bg-emerald-100 text-emerald-900" : "bg-slate-200/70 text-slate-600",
              )}
            >
              {huruf}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium">{nama}</span>
            <span className="block truncate text-[11px] text-muted-foreground tabular-nums">
              {ketNomor(loket)}
              {petugas && <span className="text-emerald-800"> Dibuka {petugas}</span>}
            </span>
          </span>
          {huruf !== null && (
            <Switch
              checked={terimaNomor}
              disabled={!boleh.ubah}
              onCheckedChange={(terima) => void gantiTerima(terima)}
              aria-label={`${nama} menerima nomor baru`}
              className={cn(SENTUH, "mr-2")}
            />
          )}
        </span>
      </UbahNama>
    </li>
  );
}
