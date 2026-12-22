"use client";

// Antrean tiap loket admisi per pos: huruf nomornya, siapa yang sedang dipanggil, dan berapa yang
// menunggu. Loket yang sedang dibuka di komputer ini ditandai.

import { useId } from "react";
import Link from "next/link";
import { DoorOpen, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import type { LoketHariIni, RingkasanLoket } from "@/lib/antrean/beranda/ringkasan";
import { samaLoket } from "@/lib/antrean/loketAntrean";
import type { LoketAntrean } from "@/lib/antrean/types";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";
import { JumlahMenunggu, LamaTunggu, sebutNomor } from "./berandaUi";

export function KartuLoket({ data, sesi }: { data: RingkasanLoket; sesi: LoketAntrean | null }) {
  const id = useId();
  const pos = data.pos.filter((p) => p.loket.length > 0);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Loket admisi" deskripsi="Huruf di kiri adalah awalan nomor loketnya">
          <Button asChild variant="ghost" size="xs" className={SENTUH}>
            <Link href="/ehis-antrian/pengaturan">
              <SlidersHorizontal aria-hidden="true" />
              Atur loket
            </Link>
          </Button>
        </KepalaKartu>

        {pos.length === 0 ? (
          <KosongData ikon={DoorOpen} judul="Belum ada loket" deskripsi="Tambahkan pos dan loket di Pengaturan supaya anjungan bisa membagikan nomor." />
        ) : (
          pos.map((p) => (
            <div key={p.kode} className="flex flex-col gap-0.5 px-4">
              <h3 className="text-[11px] font-medium text-muted-foreground">{p.nama}</h3>
              <ul className="flex flex-col">
                {p.loket.map((l) => (
                  <BarisLoket key={l.kode} loket={l} milikSaya={sesi !== null && samaLoket(sesi, { pos: l.pos, loket: l.kode })} />
                ))}
              </ul>
            </div>
          ))
        )}

        {data.tanpaLoket > 0 && (
          <p className="px-4 text-[11px] text-amber-800 tabular-nums">{data.tanpaLoket} nomor menunggu tanpa loket, boleh dipanggil dari loket mana pun.</p>
        )}
      </section>
    </Card>
  );
}

function BarisLoket({ loket: l, milikSaya }: { loket: LoketHariIni; milikSaya: boolean }) {
  const memanggil = l.dipanggil.length > 0;
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold",
          memanggil ? "bg-emerald-700 text-white" : l.tutup ? "bg-slate-50 text-slate-500" : "bg-slate-100 text-slate-700",
        )}
      >
        <span className="sr-only">Nomor </span>
        {l.huruf}
      </span>
      <div className="min-w-0 flex-1">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold">
          <span className="truncate">{l.nama}</span>
          {milikSaya && <BadgeNada tone="emerald">Loket Anda</BadgeNada>}
        </h4>
        <p className={cn("truncate text-[11px] tabular-nums", memanggil ? "font-medium text-emerald-800" : "text-muted-foreground")}>
          {memanggil ? `Memanggil ${sebutNomor(l.dipanggil)}` : l.tutup ? "Tidak menerima nomor baru" : "Menerima nomor"}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <JumlahMenunggu n={l.menunggu} />
        {l.terlama !== null && <LamaTunggu menit={l.terlama} />}
      </div>
    </li>
  );
}
