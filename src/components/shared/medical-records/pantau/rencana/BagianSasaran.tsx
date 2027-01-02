import { SIFAT_SASARAN, tulisSasaran, ukuranDitampilkan } from "@/lib/intensif/rencana/sasaran";
import type { KeadaanRencanaDTO } from "@/lib/schemas/intensif/rencanaPantau";
import { asalOksigen } from "./teksRencana";

export function BagianSasaran({ rencana: { sasaran, oksigen }, ...konteks }: { rencana: KeadaanRencanaDTO; dewasa: boolean; berventilator: boolean }) {
  const ukuran = ukuranDitampilkan(sasaran, konteks);
  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5">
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
