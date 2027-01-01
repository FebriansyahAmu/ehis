import { skalaDewasa } from "@/lib/intensif/pantau/nilai";
import { SIFAT_SASARAN, tulisSasaran, UKURAN_SASARAN } from "@/lib/intensif/rencana/sasaran";
import type { KeadaanRencanaDTO } from "@/lib/schemas/intensif/rencanaPantau";
import type { KelompokUmur } from "@/lib/vital/batas";
import { asalOksigen } from "./teksRencana";

export function BagianSasaran({ rencana: { sasaran, oksigen }, kelompok }: { rencana: KeadaanRencanaDTO; kelompok: KelompokUmur | null }) {
  const ukuran = UKURAN_SASARAN.filter((u) => u !== "rass" || sasaran.rass !== null || skalaDewasa(kelompok));
  return (
    <dl className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-y-0.5">
      {ukuran.map((u) => {
        const rentang = sasaran[u];
        return (
          <div key={u} className="contents">
            <dt className="text-slate-600">{SIFAT_SASARAN[u].nama}</dt>
            <dd className={rentang ? "font-medium text-slate-900" : "text-slate-500"}>
              {rentang ? tulisSasaran(u, rentang) : "Belum ditetapkan"}
              {u === "spo2" && oksigen && <span className="block text-[11px] font-normal text-slate-600">{asalOksigen(oksigen)}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
