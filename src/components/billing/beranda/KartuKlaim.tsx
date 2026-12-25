"use client";

// Kartu "Aktivitas klaim" Beranda Billing: feed klaim penjamin (dikirim/disetujui/ditolak/dibayar).
// Prop-driven — backend E-Klaim belum ada, jadi saat ini dipanggil dengan [] dan menampilkan
// keadaan kosong yang ringkas. Siap menerima feed nyata begitu modul E-Klaim di-backend-kan.
// Komponen shadcn: Card · Button · Badge (BadgeNada) · Empty (KosongData).

import { useId } from "react";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "./berandaUi";
import { LABEL_PENJAMIN, NADA_PENJAMIN } from "../tagihan/petaTagihan";
import { KLAIM_KIND_CFG, fmtWaktu, rpRingkas, type KlaimActivityEntry } from "./berandaBillingShared";

export default function KartuKlaim({
  entries,
  sekarang,
  bolehEklaim,
}: {
  entries: KlaimActivityEntry[];
  sekarang: Date;
  bolehEklaim: boolean;
}) {
  const id = useId();
  const disetujui = entries.filter((e) => e.kind === "Approved" || e.kind === "Paid").reduce((a, e) => a + e.nominal, 0);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Aktivitas klaim"
          deskripsi={entries.length > 0 ? `Disetujui hari ini ${rpRingkas(disetujui)}` : "Klaim BPJS, asuransi, dan Jamkesda hari ini"}
        />

        {entries.length === 0 ? (
          <KosongData ikon={ShieldCheck} judul="Belum ada aktivitas klaim" deskripsi="Feed muncul di sini setelah modul E-Klaim tersambung ke server." />
        ) : (
          <ul className="flex flex-col px-4">
            {entries.map((e) => {
              const jenis = KLAIM_KIND_CFG[e.kind];
              return (
                <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-2 text-xs">
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <BadgeNada tone={jenis.tone} titik>
                        {jenis.label}
                      </BadgeNada>
                      <BadgeNada tone={NADA_PENJAMIN[e.penjaminTipe]}>{LABEL_PENJAMIN[e.penjaminTipe]}</BadgeNada>
                    </span>
                    <span className="truncate font-semibold">{e.pasienNama}</span>
                    <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                      {e.invoiceNo} · {e.penjamin} · {e.actor}
                    </span>
                  </span>
                  <span className="text-right leading-tight">
                    <span className="block font-semibold tabular-nums">{rpRingkas(e.nominal)}</span>
                    <time dateTime={e.waktuISO} className="block text-[10.5px] text-muted-foreground tabular-nums">
                      {fmtWaktu(e.waktuISO, sekarang)}
                    </time>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {bolehEklaim && (
          <div className="-mb-1 flex justify-end px-3">
            <Button asChild variant="ghost" size="xs" className="text-emerald-800 hover:text-emerald-900">
              <Link href="/ehis-eklaim">
                Buka E-Klaim
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </section>
    </Card>
  );
}
