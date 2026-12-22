"use client";

// Hal yang perlu tindakan petugas. Tiap baris satu tautan ke halaman tempat menyelesaikannya; rose =
// mendesak, amber = perlu dilihat, dan keduanya selalu disertai kalimatnya.

import { useId } from "react";
import Link from "next/link";
import { BellRing, CalendarClock, ChevronRight, CircleCheck, DoorClosed, Hourglass, Send, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { BADGE } from "@/components/bpjs/shared/badge";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import type { Perhatian } from "@/lib/antrean/beranda/ringkasan";
import type { PosConfig } from "@/lib/antrean/loketAntrean";
import { cn } from "@/lib/ui/utils";
import { fmtDurasi } from "../board/boardShared";
import { BARIS_TAUTAN, sebutNomor, tempatTunggu } from "./berandaUi";

interface Isi {
  ikon: LucideIcon;
  judul: string;
  rinci: string;
  href: string;
}

const ANTREAN_LIST = "/ehis-antrian/antrean";

function isi(p: Perhatian, daftarPos: readonly PosConfig[]): Isi {
  switch (p.jenis) {
    case "tanpaLoket":
      return {
        ikon: DoorClosed,
        judul: "Semua loket tidak menerima nomor",
        rinci: "Pasien baru belum bisa mengambil nomor di anjungan. Nyalakan loket di Pengaturan.",
        href: "/ehis-antrian/pengaturan",
      };
    case "tungguLama":
      return {
        ikon: Hourglass,
        judul: `${p.n} pasien menunggu ${p.batas} menit lebih`,
        rinci: `Paling lama ${p.terlama.rec.nomorAntrean}, ${fmtDurasi(p.terlama.menit)} di ${tempatTunggu(p.terlama.rec, daftarPos)}`,
        href: ANTREAN_LIST,
      };
    case "kirimBpjs":
      return {
        ikon: Send,
        judul: p.gagal > 0 ? `${p.gagal} task gagal terkirim ke BPJS` : `${p.antre} task belum terkirim ke BPJS`,
        rinci: `Antrean ${sebutNomor(p.nomor)}${p.gagal > 0 && p.antre > 0 ? `, dan ${p.antre} task lain masih antre` : ""}`,
        href: "/ehis-antrian/monitoring",
      };
    case "loketTutup":
      return {
        ikon: DoorClosed,
        judul: p.loket.length === 1 ? `${p.loket[0].nama} tutup, masih ada ${p.loket[0].n} yang menunggu` : `${p.loket.length} loket tutup masih punya antrean`,
        rinci: `Nomor berawalan ${sebutNomor(p.loket.map((l) => l.huruf))} perlu dipanggil dari loket lain`,
        href: ANTREAN_LIST,
      };
    case "belumDatang":
      return {
        ikon: BellRing,
        judul: p.panggilan.length === 1 ? `${p.panggilan[0].rec.nomorAntrean} belum datang` : `${p.panggilan.length} nomor belum datang`,
        rinci: p.panggilan.length === 1 ? `Sudah ${p.panggilan[0].kali} kali dipanggil` : `${sebutNomor(p.panggilan.map((x) => x.rec.nomorAntrean))} sudah dipanggil ulang`,
        href: ANTREAN_LIST,
      };
    case "bookingLewat":
      return {
        ikon: CalendarClock,
        judul: `${p.nomor.length} booking lewat jam layanan, belum check-in`,
        rinci: `Antrean ${sebutNomor(p.nomor)}`,
        href: ANTREAN_LIST,
      };
  }
}

export function KartuPerhatian({ daftar, daftarPos }: { daftar: readonly Perhatian[]; daftarPos: readonly PosConfig[] }) {
  const id = useId();
  const mendesak = daftar.some((p) => p.nada === "rose");

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex h-full flex-col gap-2 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Perlu ditindaklanjuti" deskripsi={daftar.length > 0 ? "Tekan salah satu untuk membuka halamannya" : "Antrean, loket, dan kiriman BPJS dipantau di sini"}>
          <span role="status">
            {daftar.length > 0 && <BadgeNada tone={mendesak ? "rose" : "amber"}>{daftar.length} hal</BadgeNada>}
          </span>
        </KepalaKartu>

        {daftar.length === 0 ? (
          <KosongData ikon={CircleCheck} judul="Tidak ada yang tertahan" deskripsi="Tidak ada pasien yang menunggu terlalu lama, dan semua task sudah terkirim." />
        ) : (
          <ul className="flex flex-col px-2">
            {daftar.map((p) => {
              const { ikon: Ikon, judul, rinci, href } = isi(p, daftarPos);
              return (
                <li key={p.jenis}>
                  <Item asChild size="sm" className={BARIS_TAUTAN}>
                    <Link href={href}>
                      <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", BADGE[p.nada])}>
                        <Ikon className="size-4" />
                      </span>
                      <ItemContent className="min-w-0 gap-0">
                        <ItemTitle className="w-auto text-xs font-semibold tabular-nums">
                          <span>
                            {p.nada === "rose" && <span className="sr-only">Mendesak: </span>}
                            {judul}
                          </span>
                        </ItemTitle>
                        <ItemDescription className="text-[11px] text-pretty tabular-nums">{rinci}</ItemDescription>
                      </ItemContent>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                      />
                    </Link>
                  </Item>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Card>
  );
}
