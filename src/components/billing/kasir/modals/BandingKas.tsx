import { totalShiftNonTunai, type KasirShift } from "@/lib/billing/kasirShiftMock";
import { rupiah } from "@/lib/billing/uangPasien";
import { cn } from "@/lib/ui/utils";
import { METODE_CFG, METODE_ORDER } from "../../invoice/invoiceShared";
import type { HitunganKas } from "./isianTutup";

const KOTAK = "rounded-xl bg-slate-50 px-3 py-2.5 text-xs";
const BARIS = "flex items-baseline justify-between gap-4";
const NON_TUNAI = METODE_ORDER.filter((m) => m !== "Tunai");

const bertanda = (nominal: number): string => (nominal < 0 ? `−${rupiah(-nominal)}` : rupiah(nominal));

function nadaSelisih(selisih: number) {
  if (selisih === 0) return { sebutan: "Uangnya pas", warna: "text-emerald-700" };
  if (selisih > 0) return { sebutan: "Uangnya lebih", warna: "text-sky-700" };
  return { sebutan: "Uangnya kurang", warna: "text-rose-700" };
}

export function BandingKas({ shift, kas }: { shift: KasirShift; kas: HitunganKas | null }) {
  const nada = kas ? nadaSelisih(kas.selisih) : { sebutan: "Selisih", warna: "text-muted-foreground" };
  const rincian = [
    ["Saldo awal", shift.bukaSaldoAwal],
    ["Tunai masuk", shift.totalByMetode.Tunai],
    ["Refund tunai", 0 - shift.totalRefundTunai],
    ["Seharusnya di laci", kas?.seharusnya],
  ] as const;

  return (
    <div className={KOTAK}>
      <dl className="flex flex-col gap-1">
        {rincian.map(([nama, nominal]) => (
          <div key={nama} className={cn(BARIS, "text-muted-foreground last:font-medium last:text-foreground")}>
            <dt>{nama}</dt>
            <dd className="tabular-nums">{kas && nominal !== undefined ? bertanda(nominal) : "—"}</dd>
          </div>
        ))}
      </dl>
      <p role="status" className={cn(BARIS, "mt-2 border-t border-slate-200 pt-2 font-semibold", nada.warna)}>
        <span>{nada.sebutan}</span>
        <span className="text-base tabular-nums">{kas ? rupiah(Math.abs(kas.selisih)) : "—"}</span>
      </p>
    </div>
  );
}

export function RingkasanNonTunai({ shift }: { shift: KasirShift }) {
  const { totalByMetode, totalRefund, totalRefundTunai } = shift;
  const refund = totalRefund - totalRefundTunai;
  const baris = [
    ...NON_TUNAI.map((m) => [METODE_CFG[m].label, totalByMetode[m]] as const),
    ["Refund bukan tunai", -refund] as const,
  ].filter(([, nominal]) => nominal !== 0);

  return (
    <section aria-label="Pembayaran bukan tunai" className={KOTAK}>
      {baris.length === 0 ? (
        <p className="text-muted-foreground">Tidak ada pembayaran bukan tunai di shift ini.</p>
      ) : (
        <>
          <p className="text-muted-foreground">Bukan tunai. Cocokkan dengan struk EDC dan mutasi rekening.</p>
          <dl className="mt-1.5 flex flex-col gap-1">
            {[...baris, ["Total bukan tunai", totalShiftNonTunai(totalByMetode) - refund] as const].map(([nama, nominal]) => (
              <div key={nama} className={cn(BARIS, "last:font-medium")}>
                <dt>{nama}</dt>
                <dd className="tabular-nums">{bertanda(nominal)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
}
