import { useId } from "react";
import Link from "next/link";
import { ChevronRight, MonitorPlay } from "lucide-react";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { useCan } from "@/components/auth/Can";
import { Card } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { antrianNav, navItemVisible } from "@/lib/navigation";
import { BARIS_TAUTAN } from "./berandaUi";

const KETERANGAN = {
  "/ehis-antrian/antrean": "Buka loket, panggil, dan terima pasien",
  "/ehis-antrian/monitoring": "Waktu pelayanan yang dikirim ke BPJS",
  "/ehis-antrian/pengaturan": "Pos, loket, dan poli yang menerima antrean",
  "/ehis-antrian/referensi": "Poli HFIS dan kapasitas Mobile JKN",
} as const;

type HrefMenu = keyof typeof KETERANGAN;

const MENU = antrianNav
  .flatMap((grup) => grup.items)
  .filter((item): item is typeof item & { href: HrefMenu } => item.href in KETERANGAN);

export function MenuAntrean({ info = {} }: { info?: Partial<Record<HrefMenu, string>> }) {
  const id = useId();
  const can = useCan();
  const menu = MENU.filter((item) => navItemVisible(item, can));

  return (
    <Card className={KARTU}>
      <nav aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-2 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Menu antrean" deskripsi="Halaman kerja dan pengaturan modul ini" />
        {menu.length === 0 && (
          <KosongData
            ikon={MonitorPlay}
            judul="Akun ini khusus untuk layar dan anjungan"
            deskripsi="Buka layarnya lewat tombol di kanan atas."
          />
        )}
        <ul className="grid gap-x-2 px-2 empty:hidden @lg:grid-cols-2 @4xl:grid-cols-4">
          {menu.map(({ href, icon: Ikon, label }) => (
            <li key={href}>
              <Item asChild size="sm" className={BARIS_TAUTAN}>
                <Link href={href}>
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-emerald-50 group-hover:text-emerald-700"
                  >
                    <Ikon className="size-4" />
                  </span>
                  <ItemContent className="min-w-0 gap-0">
                    <ItemTitle className="text-xs font-semibold">{label}</ItemTitle>
                    <ItemDescription className="line-clamp-1 text-[11px] tabular-nums">
                      {info[href] ?? KETERANGAN[href]}
                    </ItemDescription>
                  </ItemContent>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                </Link>
              </Item>
            </li>
          ))}
        </ul>
      </nav>
    </Card>
  );
}
