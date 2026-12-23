import { useId } from "react";
import Link from "next/link";
import { DoorOpen, SlidersHorizontal } from "lucide-react";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { LoketHariIni, RingkasanLoket } from "@/lib/antrean/beranda/loketHariIni";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";
import { JumlahMenunggu, LamaTunggu } from "./berandaUi";

export function KartuLoket({ data }: { data: RingkasanLoket }) {
  const id = useId();
  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Loket admisi"
          deskripsi="Huruf di kiri adalah awalan nomor loketnya"
        >
          <Button asChild variant="ghost" size="xs" className={SENTUH}>
            <Link href="/ehis-antrian/pengaturan">
              <SlidersHorizontal aria-hidden="true" />
              Atur loket
            </Link>
          </Button>
        </KepalaKartu>

        {data.pos.length === 0 && (
          <KosongData
            ikon={DoorOpen}
            judul="Belum ada loket"
            deskripsi="Tambahkan pos dan loket di Pengaturan supaya anjungan bisa membagikan nomor."
          />
        )}
        {data.pos.map((p) => (
          <div key={p.id} className="flex flex-col gap-0.5 px-4">
            <h3 className="text-[11px] font-medium text-muted-foreground">{p.nama}</h3>
            <ul className="flex flex-col">
              {p.loket.map((l) => (
                <BarisLoket key={l.id} loket={l} />
              ))}
            </ul>
          </div>
        ))}

        {data.tanpaLoket > 0 && (
          <p className="px-4 text-[11px] text-amber-800 tabular-nums">
            {data.tanpaLoket} nomor menunggu tanpa loket, boleh dipanggil dari loket mana pun.
          </p>
        )}
      </section>
    </Card>
  );
}

function ketLoket({ sesi, melayani }: LoketHariIni): string {
  if (!sesi) return "Belum dibuka";
  if (!melayani) return sesi.petugas;
  return `${melayani.status === "DipanggilAdmisi" ? "Memanggil" : "Melayani"} ${melayani.nomor}, ${sesi.petugas}`;
}

function BarisLoket({ loket }: { loket: LoketHariIni }) {
  const { sesi, melayani } = loket;
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold",
          melayani ? "bg-emerald-700 text-white" : sesi ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600",
        )}
      >
        <span className="sr-only">Nomor </span>
        {loket.huruf}
      </span>
      <div className="min-w-0 flex-1">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold">
          <span className="truncate">{loket.nama}</span>
          {sesi?.milikSaya && <BadgeNada tone="emerald">Loket Anda</BadgeNada>}
          {!loket.terimaNomor && <BadgeNada tone="slate">Tidak menerima nomor</BadgeNada>}
        </h4>
        <p
          className={cn(
            "truncate text-[11px] tabular-nums",
            melayani ? "font-medium text-emerald-800" : "text-muted-foreground",
          )}
        >
          {ketLoket(loket)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <JumlahMenunggu n={loket.menunggu} />
        {loket.terlama !== null && <LamaTunggu menit={loket.terlama} />}
      </div>
    </li>
  );
}
