import { useId } from "react";
import Link from "next/link";
import {
  BellRing,
  CalendarClock,
  ChevronRight,
  CircleCheck,
  DoorClosed,
  Hourglass,
  NotebookPen,
  Send,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import { BADGE } from "@/components/bpjs/shared/badge";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { tempatTunggu } from "@/lib/antrean/beranda/menunggu";
import type { Perhatian } from "@/lib/antrean/beranda/perhatian";
import { BATAS_TANPA_NOMOR } from "@/lib/antrean/farmasi/antreanFarmasi";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { cn } from "@/lib/ui/utils";
import { fmtDurasi } from "../board/boardShared";
import { BARIS_TAUTAN, sebutNomor } from "./berandaUi";

interface Isi {
  ikon: LucideIcon;
  judul: string;
  rinci: string;
  href: string;
}

type Khusus<J extends Perhatian["jenis"]> = Extract<Perhatian, { jenis: J }>;

const ANTREAN_LIST = "/ehis-antrian/antrean";

function isiKiriman({ gagal, terlambat, nomor }: Khusus<"kirimBpjs">): Isi {
  const lain = gagal > 0 && terlambat > 0 ? `, dan ${terlambat} task lain belum terkirim` : "";
  return {
    ikon: Send,
    judul: gagal > 0 ? `${gagal} task gagal terkirim ke BPJS` : `${terlambat} task lebih dari 15 menit belum terkirim`,
    rinci: `Antrean ${sebutNomor(nomor)}${lain}`,
    href: "/ehis-antrian/monitoring",
  };
}

function isiLoketKosong({ loket }: Khusus<"loketKosong">): Isi {
  const [pertama] = loket;
  return {
    ikon: DoorClosed,
    judul:
      loket.length === 1
        ? `${pertama.nama} belum dibuka, ada ${pertama.menunggu} yang menunggu`
        : `${loket.length} loket belum dibuka, padahal ada antreannya`,
    rinci: `Nomor berawalan ${sebutNomor(loket.flatMap((l) => l.huruf ?? []))} perlu dipanggil dari loket lain`,
    href: ANTREAN_LIST,
  };
}

function isiBelumDatang({ antrean }: Khusus<"belumDatang">): Isi {
  const [pertama] = antrean;
  return {
    ikon: BellRing,
    judul: antrean.length === 1 ? `${nomorTampil(pertama)} belum datang` : `${antrean.length} nomor belum datang`,
    rinci:
      antrean.length === 1
        ? `Sudah ${pertama.panggilanKe} kali dipanggil`
        : `${sebutNomor(antrean.map(nomorTampil))} sudah dipanggil ulang`,
    href: ANTREAN_LIST,
  };
}

function isiBelumSelesai({ menungguDokter, tidakDilayani, lebih, halaman }: Khusus<"belumSelesai">): Isi {
  const rinci = [
    menungguDokter > 0 && `${menungguDokter} menunggu dokter menekan Selesaikan`,
    tidakDilayani > 0 && `${tidakDilayani} tidak pernah dilayani`,
  ];
  return {
    ikon: NotebookPen,
    judul: `${menungguDokter + tidakDilayani}${lebih ? "+" : ""} kunjungan hari sebelumnya belum ditutup`,
    rinci: rinci.filter(Boolean).join(", "),
    href: halaman,
  };
}

function isiPerhatian(p: Perhatian): Isi {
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
        judul: `${p.jumlah} pasien menunggu ${p.batas} menit lebih`,
        rinci: `Paling lama ${nomorTampil(p.terlama.antrean)}, ${fmtDurasi(p.terlama.menit)} di ${tempatTunggu(p.terlama)}`,
        href: ANTREAN_LIST,
      };
    case "kirimBpjs":
      return isiKiriman(p);
    case "loketKosong":
      return isiLoketKosong(p);
    case "belumDatang":
      return isiBelumDatang(p);
    case "tanpaNomorFarmasi":
      return {
        ikon: Ticket,
        judul: `${p.nomor.length} pasien belum mengambil nomor farmasi`,
        rinci: `Antrean ${sebutNomor(p.nomor)} selesai di poli ${BATAS_TANPA_NOMOR} menit lebih, resepnya masih menunggu`,
        href: ANTREAN_LIST,
      };
    case "bookingLewat":
      return {
        ikon: CalendarClock,
        judul: `${p.nomor.length} booking lewat jam layanan, belum check-in`,
        rinci: `Antrean ${sebutNomor(p.nomor)}`,
        href: ANTREAN_LIST,
      };
    case "belumSelesai":
      return isiBelumSelesai(p);
  }
}

export function KartuPerhatian({ daftar }: { daftar: readonly Perhatian[] }) {
  const id = useId();
  const mendesak = daftar.some((p) => p.nada === "rose");

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex h-full flex-col gap-2 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Perlu ditindaklanjuti"
          deskripsi={
            daftar.length > 0
              ? "Tekan salah satu untuk membuka halamannya"
              : "Antrean, loket, dan kiriman BPJS dipantau di sini"
          }
        >
          <span role="status">
            {daftar.length > 0 && <BadgeNada tone={mendesak ? "rose" : "amber"}>{daftar.length} hal</BadgeNada>}
          </span>
        </KepalaKartu>

        {daftar.length === 0 ? (
          <KosongData
            ikon={CircleCheck}
            judul="Tidak ada yang tertahan"
            deskripsi="Tidak ada pasien yang menunggu terlalu lama atau belum datang saat dipanggil."
          />
        ) : (
          <ul className="flex flex-col px-2">
            {daftar.map((p) => (
              <BarisPerhatian key={p.jenis} nada={p.nada} {...isiPerhatian(p)} />
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}

function BarisPerhatian({ nada, ikon: Ikon, judul, rinci, href }: Isi & Pick<Perhatian, "nada">) {
  return (
    <li>
      <Item asChild size="sm" className={BARIS_TAUTAN}>
        <Link href={href}>
          <span
            aria-hidden="true"
            className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", BADGE[nada])}
          >
            <Ikon className="size-4" />
          </span>
          <ItemContent className="min-w-0 gap-0">
            <ItemTitle className="w-auto text-xs font-semibold tabular-nums">
              <span>
                {nada === "rose" && <span className="sr-only">Mendesak: </span>}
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
}
