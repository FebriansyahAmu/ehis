"use client";

// Ringkasan catatan di kolom samping tab koding: catatan yang disematkan (maks. 2, dipotong 3 baris) +
// jumlah komentar terbuka. "Buka" pindah ke tab Catatan & komentar.
// Komponen shadcn: Card · Button · Badge (BadgeNada).

import { useId } from "react";
import { Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { CatatanKlaimDTO } from "@/lib/schemas/eklaim/catatan";
import { angka, waktuRelatif } from "../../shared/klaimLabel";
import { BadgeNada, KARTU } from "../../shared/klaimUi";
import { TOPIK_LABEL, komentarTerbuka } from "./catatanLabel";

const MAKS = 2;

export default function CatatanRingkas({ catatan, onBuka }: { catatan: CatatanKlaimDTO[] | null; onBuka: () => void }) {
  const id = useId();
  if (!catatan) return null;
  const sematan = catatan.filter((c) => c.disematkan);
  const terbuka = komentarTerbuka(catatan);
  return (
    <Card className={KARTU}>
      <section aria-labelledby={id} className="flex flex-col gap-2.5 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id={id} className="text-xs font-semibold">
            Catatan
          </h2>
          <Button type="button" variant="ghost" size="xs" onClick={onBuka} className="text-teal-800 hover:bg-teal-50">
            {catatan.length === 0 ? "Tulis" : "Buka semua"}
          </Button>
        </div>
        {terbuka > 0 && (
          <BadgeNada tone="amber" titik className="w-fit tabular-nums">
            {angka(terbuka)} komentar menunggu tindak lanjut
          </BadgeNada>
        )}
        {sematan.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {sematan.slice(0, MAKS).map((c) => (
              <li key={c.id} className="flex flex-col gap-0.5 rounded-lg bg-teal-50/50 px-2.5 py-2 ring-1 ring-teal-100">
                <span className="flex flex-wrap items-center gap-x-1.5 text-[10px] text-muted-foreground">
                  <Pin aria-hidden="true" className="size-3 text-teal-700" />
                  {TOPIK_LABEL[c.topik]} · {c.oleh} · <time dateTime={c.at}>{waktuRelatif(c.at)}</time>
                </span>
                <p className="line-clamp-3 text-[11px] break-words whitespace-pre-wrap">{c.isi}</p>
              </li>
            ))}
            {sematan.length > MAKS && <li className="text-[11px] text-muted-foreground">+{angka(sematan.length - MAKS)} catatan disematkan lainnya</li>}
          </ul>
        ) : (
          terbuka === 0 && <p className="text-[11px] text-muted-foreground">{catatan.length === 0 ? "Belum ada catatan untuk klaim ini." : "Tidak ada catatan yang disematkan."}</p>
        )}
      </section>
    </Card>
  );
}
