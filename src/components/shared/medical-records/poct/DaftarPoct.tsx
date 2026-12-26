import { LencanaFlag } from "@/components/lab/LencanaFlag";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { LabValueDTO } from "@/lib/schemas/lab/labResult";
import type { PoctDTO } from "@/lib/schemas/lab/poct";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

function NilaiPoct({ nilai, tunggal, coret }: { nilai: LabValueDTO; tunggal: boolean; coret: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
      {!tunggal && <span className="text-slate-600">{nilai.nama}</span>}
      <span className={cn("font-semibold tabular-nums", coret ? "text-slate-500 line-through" : nilai.flag === "C" ? "text-rose-700" : "text-slate-900")}>
        {nilai.nilai} {nilai.satuan}
      </span>
      {!coret && nilai.flag && <LencanaFlag flag={nilai.flag} />}
      <span className="text-[11px] text-slate-500 tabular-nums">Rujukan {nilai.rujukanStr}</span>
    </li>
  );
}

function BarisPoct({ hasil, onBatal }: { hasil: PoctDTO; onBatal?: () => void }) {
  const { dibatalkan } = hasil;
  const terisi = hasil.nilai.filter((n) => n.nilai);
  return (
    <li className="flex items-start gap-3 py-2.5">
      <time dateTime={hasil.waktu} className="w-24 shrink-0 pt-px text-[11px] text-slate-600 tabular-nums">{waktuSingkat(hasil.waktu)}</time>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-xs font-medium text-slate-900">{hasil.nama}</p>
        <ul className="space-y-0.5">
          {terisi.map((n) => <NilaiPoct key={n.id} nilai={n} tunggal={hasil.nilai.length === 1} coret={!!dibatalkan} />)}
        </ul>
        <p className="text-[11px] text-slate-500">{[hasil.alat, hasil.petugas, hasil.catatan].filter(Boolean).join(" · ")}</p>
        {hasil.laporanKritis.map((l) => (
          <p key={l.testNama} className="text-[11px] text-rose-800">
            {l.testNama} dilaporkan ke {l.konfirmasiOleh} ({l.metode?.toLowerCase()}, {l.waktu})
          </p>
        ))}
        {dibatalkan && <p className="text-[11px] text-slate-600">Dibatalkan {dibatalkan.oleh}, {waktuSingkat(dibatalkan.pada)}: {dibatalkan.alasan}</p>}
      </div>
      {onBatal && !dibatalkan && hasil.milikSaya && (
        <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "text-slate-600 hover:text-rose-700")} onClick={onBatal} aria-label={`Batalkan hasil ${hasil.nama} ${waktuSingkat(hasil.waktu)}`}>
          Batalkan
        </Button>
      )}
    </li>
  );
}

export function DaftarPoct({ hasil, onBatal }: { hasil: readonly PoctDTO[]; onBatal?: (hasil: PoctDTO) => void }) {
  if (hasil.length === 0) return <p className="py-4 text-center text-xs text-slate-600">Belum ada hasil POCT di kunjungan ini.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {hasil.map((h) => <BarisPoct key={h.id} hasil={h} onBatal={onBatal && (() => onBatal(h))} />)}
    </ul>
  );
}
