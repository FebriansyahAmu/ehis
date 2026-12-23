import { Pencil } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { belumDilayani, jumlahPos } from "@/lib/antrean/pengaturan/pengaturan";
import type { PoliAntreanDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";

type SetPoli = (pos: PosDTO, poli: readonly PoliAntreanDTO[], dilayani: boolean) => void;

interface Props {
  judulId: string;
  semua: readonly PoliAntreanDTO[];
  baris: readonly PoliAntreanDTO[];
  pos: readonly PosDTO[];
  terkunci: boolean;
  onSet: SetPoli;
  onUbah?: (poli: PoliAntreanDTO) => void;
}

function KepalaPos({ pos, semua, terkunci, onSet }: { pos: PosDTO } & Pick<Props, "semua" | "terkunci" | "onSet">) {
  const dilayani = semua.filter((p) => pos.poliIds.includes(p.id)).length;
  const penuh = dilayani === semua.length;
  return (
    <th scope="col" className="min-w-32 px-3 py-2 align-bottom font-medium @max-2xl:p-0">
      <label className="flex items-center gap-2 text-foreground">
        <Checkbox
          checked={penuh || (dilayani > 0 && "indeterminate")}
          disabled={terkunci}
          onCheckedChange={() => onSet(pos, semua, !penuh)}
          aria-label={`Semua poli untuk ${pos.nama}`}
        />
        <span className="min-w-0">
          <span className="block">{pos.nama}</span>
          <span className="block font-normal text-muted-foreground tabular-nums">
            {dilayani} dari {semua.length} poli
          </span>
        </span>
      </label>
    </th>
  );
}

function StatusPoli({ poli, pos }: { poli: PoliAntreanDTO; pos: readonly PosDTO[] }) {
  if (!poli.aktif) return <BadgeNada tone="slate">Tidak menerima antrean</BadgeNada>;
  if (belumDilayani(pos, poli)) return <BadgeNada tone="amber">Belum dilayani</BadgeNada>;
  return <span className="text-muted-foreground tabular-nums">{jumlahPos(pos, poli.id)} pos</span>;
}

export function MatriksPoli({ judulId, semua, baris, pos, terkunci, onSet, onUbah }: Props) {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-labelledby={judulId}
      className="@container relative max-h-[70dvh] overflow-auto outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <table className="w-full border-collapse text-left text-xs @max-2xl:block">
        <thead className="sticky top-0 z-20 bg-card shadow-[inset_0_-1px_0_var(--color-slate-200)] @max-2xl:static @max-2xl:block">
          <tr className="text-[11px] text-muted-foreground @max-2xl:flex @max-2xl:flex-col @max-2xl:gap-2 @max-2xl:px-4 @max-2xl:pb-3">
            <th scope="col" className="sticky left-0 z-10 bg-card px-4 py-2 font-medium @max-2xl:hidden">
              Poli
            </th>
            {pos.map((p) => (
              <KepalaPos key={p.id} pos={p} semua={semua} terkunci={terkunci} onSet={onSet} />
            ))}
            <th scope="col" className="px-4 py-2 text-right font-medium @max-2xl:hidden">
              Dilayani
            </th>
            {onUbah && (
              <th scope="col" className="@max-2xl:hidden">
                <span className="sr-only">Ubah poli</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="@max-2xl:block">
          {baris.map((poli) => (
            <tr
              key={poli.id}
              className="group border-b border-slate-100 last:border-0 hover:bg-slate-50 @max-2xl:flex @max-2xl:flex-wrap @max-2xl:items-center @max-2xl:gap-x-2 @max-2xl:px-4 @max-2xl:py-3"
            >
              <th
                scope="row"
                className="sticky left-0 z-10 bg-card px-4 py-1.5 font-medium group-hover:bg-slate-50 @max-2xl:static @max-2xl:min-w-0 @max-2xl:flex-1 @max-2xl:px-0"
              >
                {poli.nama}
                <span className="ml-1.5 font-normal text-muted-foreground">
                  {poli.kode}
                  {poli.kodeBpjs ? `, BPJS ${poli.kodeBpjs}` : ", tanpa kode BPJS"}
                </span>
              </th>
              {pos.map((p) => (
                <td key={p.id} className="p-0 @max-2xl:order-last @max-2xl:w-full">
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 px-3 has-disabled:cursor-default @max-2xl:min-h-8 @max-2xl:px-0">
                    <Checkbox
                      checked={p.poliIds.includes(poli.id)}
                      disabled={terkunci}
                      onCheckedChange={(dilayani) => onSet(p, [poli], dilayani === true)}
                      aria-label={`${poli.nama} dilayani ${p.nama}`}
                    />
                    <span aria-hidden="true" className="@2xl:hidden">
                      {p.nama}
                    </span>
                  </label>
                </td>
              ))}
              <td className="px-4 py-1.5 text-right whitespace-nowrap @max-2xl:p-0">
                <StatusPoli poli={poli} pos={pos} />
              </td>
              {onUbah && (
                <td className="w-0 py-1.5 pr-4 @max-2xl:p-0">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className={cn(SENTUH, "text-muted-foreground")}
                    onClick={() => onUbah(poli)}
                  >
                    <Pencil aria-hidden="true" />
                    <span className="sr-only">Ubah {poli.nama}</span>
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
