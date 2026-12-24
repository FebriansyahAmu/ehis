import { useId } from "react";
import Link from "next/link";
import { BellRing, Eye, FolderOpen, LogIn, MoreHorizontal, PhoneCall, UserCheck, XCircle } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  aksiTersedia,
  diLoketIni,
  lamaTunggu,
  menitSejak,
  namaDokter,
  namaPasien,
  namaPoli,
  sebutanHenti,
  urlKunjungan,
  type Penghentian,
} from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { STATUS_AKHIR } from "@/lib/schemas/antrean/nilai";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { cn } from "@/lib/ui/utils";
import { TombolAksi } from "./TombolAksi";
import {
  BayarBadge,
  JenisBadge,
  NADA_TUNGGU,
  SUMBER_LABEL,
  StatusBadge,
  fmtDurasi,
  fmtJam,
  nadaTunggu,
  tanggalPesan,
} from "./boardShared";

const KOLOM = ["Antrean", "Pasien", "Poli & dokter", "Bayar", "Waktu", "Status", "Aksi"] as const;

const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle group-last:border-b-0",
  "@max-4xl:border-0 @max-4xl:p-0 @max-4xl:before:mb-0.5 @max-4xl:before:block @max-4xl:before:text-[11px] @max-4xl:before:text-muted-foreground @max-4xl:before:content-[attr(data-label)]",
);

export interface AksiPapan {
  sesi: SesiLoketDTO | null;
  sibuk: string | null;
  bolehMelayani: boolean;
  henti: (a: AntreanDTO) => Penghentian;
  onDetail: (a: AntreanDTO) => void;
  onHadir: (a: AntreanDTO) => void;
  onPanggil: (a: AntreanDTO) => void;
  onRespon: (a: AntreanDTO) => void;
  onHentikan: (a: AntreanDTO) => void;
}

export function AntreanTable({ daftar, sekarang, aksi }: { daftar: AntreanDTO[]; sekarang: number; aksi: AksiPapan }) {
  const id = useId();
  return (
    <div
      role="region"
      tabIndex={0}
      aria-labelledby={`${id}-caption`}
      className="@container relative max-h-[min(40rem,70dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
    >
      <table className="w-full border-separate border-spacing-0 text-left text-xs @max-4xl:block">
        <caption id={`${id}-caption`} className="sr-only">
          Daftar antrean loket admisi
        </caption>
        <thead className="sticky top-0 z-10 bg-white @max-4xl:hidden">
          <tr>
            {KOLOM.map((k) => (
              <th
                key={k}
                scope="col"
                className="border-b border-slate-100 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground last:text-right"
              >
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="@max-4xl:flex @max-4xl:flex-col @max-4xl:gap-2">
          {daftar.map((a) => (
            <Baris key={a.id} antrean={a} sekarang={sekarang} aksi={aksi} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Baris({ antrean: a, sekarang, aksi }: { antrean: AntreanDTO; sekarang: number; aksi: AksiPapan }) {
  const loket = a.status === "MenungguAdmisi" ? a.loket : aksiTersedia(a).respon ? a.loketPemanggil : null;
  const keteranganLoket = loket && `di ${loket.nama}`;

  return (
    <tr
      className={cn(
        "group transition-colors hover:bg-slate-50/80",
        "@max-4xl:grid @max-4xl:grid-cols-2 @max-4xl:gap-x-3 @max-4xl:gap-y-2.5 @max-4xl:rounded-xl @max-4xl:bg-slate-50 @max-4xl:p-3",
        diLoketIni(a, aksi.sesi) && "bg-blue-50/60 hover:bg-blue-50 @max-4xl:bg-blue-50/70",
      )}
    >
      <th scope="row" className={cn(SEL, "font-normal whitespace-nowrap @max-4xl:col-span-2 @max-4xl:before:hidden")}>
        <span className="flex items-center gap-2 @max-4xl:justify-between">
          <span className={cn("text-sm font-semibold tabular-nums", STATUS_AKHIR.includes(a.status) && "text-muted-foreground")}>
            {a.nomor}
          </span>
          <span className="flex flex-wrap items-center gap-1.5 @4xl:hidden">
            {keteranganLoket && <span className="text-[11px] text-muted-foreground">{keteranganLoket}</span>}
            <StatusBadge status={a.status} />
          </span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-1">
          <JenisBadge jenis={a.jenisPasien} />
          {a.nomorPoli && a.nomorPoli !== a.nomor && (
            <BadgeNada tone="emerald">
              <span className="tabular-nums">Poli {a.nomorPoli}</span>
            </BadgeNada>
          )}
          {a.nomorFarmasi && (
            <BadgeNada tone="teal">
              <span className="tabular-nums">Farmasi {a.nomorFarmasi}</span>
            </BadgeNada>
          )}
          {a.prioritas && <BadgeNada tone="amber">Prioritas</BadgeNada>}
          <span className="text-[11px] text-muted-foreground">{SUMBER_LABEL[a.sumber]}</span>
        </span>
      </th>

      <td data-label="Pasien" className={cn(SEL, "@max-4xl:col-span-2")}>
        <button
          type="button"
          onClick={() => aksi.onDetail(a)}
          aria-haspopup="dialog"
          className="max-w-full truncate rounded-sm text-left text-xs font-medium underline-offset-2 outline-none hover:text-emerald-800 hover:underline focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          {namaPasien(a)}
          <span className="sr-only">, lihat detail antrean {a.nomor}</span>
        </button>
        <p className="text-[11px] tabular-nums">
          {a.pasien ? (
            <span className="text-muted-foreground">{a.pasien.noRm}</span>
          ) : (
            <span className="font-medium text-amber-800">Belum punya No. RM</span>
          )}
        </p>
      </td>

      <td data-label="Poli & dokter" className={cn(SEL, "min-w-0 @max-4xl:col-span-2")}>
        <p className="truncate font-medium">{namaPoli(a)}</p>
        <p className="max-w-56 truncate text-[11px] text-muted-foreground">{namaDokter(a)}</p>
      </td>

      <td data-label="Bayar" className={SEL}>
        <BayarBadge caraBayar={a.caraBayar} />
      </td>

      <td data-label="Waktu" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
        <Waktu antrean={a} sekarang={sekarang} />
      </td>

      <td data-label="Status" className={cn(SEL, "@max-4xl:hidden")}>
        <StatusBadge status={a.status} />
        {keteranganLoket && (
          <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
            {a.panggilanKe > 1 && <BellRing className="size-3 text-amber-700" aria-hidden="true" />}
            {a.panggilanKe > 1 ? `${a.panggilanKe}× dipanggil, ${keteranganLoket}` : keteranganLoket}
          </p>
        )}
      </td>

      <td className={cn(SEL, "text-right whitespace-nowrap @max-4xl:col-span-2 @max-4xl:before:hidden")}>
        <div className="inline-flex items-center gap-1">
          <AksiUtama antrean={a} aksi={aksi} />
          <MenuBaris antrean={a} aksi={aksi} />
        </div>
      </td>
    </tr>
  );
}

function Waktu({ antrean: a, sekarang }: { antrean: AntreanDTO; sekarang: number }) {
  const tunggu = lamaTunggu(a, sekarang);
  const dipesan = tanggalPesan(a);
  return (
    <>
      {tunggu !== null ? (
        <p className={cn("font-medium", NADA_TUNGGU[nadaTunggu(tunggu)])}>Tunggu {fmtDurasi(tunggu)}</p>
      ) : a.status === "DipanggilAdmisi" && a.dipanggilAt ? (
        <p>Dipanggil {fmtDurasi(menitSejak(a.dipanggilAt, sekarang))} lalu</p>
      ) : (
        <p>{dipesan ? `Dipesan ${dipesan}` : `Ambil ${fmtJam(a.createdAt)}`}</p>
      )}
      {a.estimasiAt && <p className="text-[11px] text-muted-foreground">Est. poli {fmtJam(a.estimasiAt)}</p>}
    </>
  );
}

function AksiUtama({ antrean: a, aksi }: { antrean: AntreanDTO; aksi: AksiPapan }) {
  const { hadir, panggil, ulang } = aksiTersedia(a);
  if (aksi.bolehMelayani && hadir) {
    return (
      <TombolAksi
        variant="secondary"
        ikon={LogIn}
        berjalan={aksi.sibuk === `hadir:${a.id}`}
        terkunci={aksi.sibuk !== null}
        onClick={() => aksi.onHadir(a)}
      >
        Hadir
        <span className="sr-only"> {namaPasien(a)}</span>
      </TombolAksi>
    );
  }
  if (!aksi.bolehMelayani || !(panggil || diLoketIni(a, aksi.sesi))) return null;
  const jalankan = panggil ? aksi.onPanggil : aksi.onRespon;
  return (
    <TombolAksi
      gaya="utama"
      ikon={panggil ? PhoneCall : UserCheck}
      berjalan={aksi.sibuk === `${panggil ? "panggil" : "layani"}:${a.id}`}
      terkunci={aksi.sibuk !== null}
      onClick={() => jalankan(a)}
    >
      {panggil ? "Panggil" : ulang ? "Respon" : "Lanjutkan"}
      <span className="sr-only"> {a.nomor}</span>
    </TombolAksi>
  );
}

function MenuBaris({ antrean: a, aksi }: { antrean: AntreanDTO; aksi: AksiPapan }) {
  const { panggil, ulang, respon } = aksiTersedia(a);
  const melayani = aksi.bolehMelayani && (panggil || respon);
  const henti = sebutanHenti(aksi.henti(a));
  const terkunci = aksi.sibuk !== null;
  const tanpaLoket = aksi.sesi === null;
  const alamatKunjungan = urlKunjungan(a);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground data-[state=open]:bg-slate-100 data-[state=open]:text-foreground">
          <MoreHorizontal aria-hidden="true" />
          <span className="sr-only">Aksi lain antrean {a.nomor}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 rounded-xl border-0 p-1 shadow-lg ring-1 ring-slate-200/70">
        {melayani && tanpaLoket && (
          <DropdownMenuLabel className="text-[11px] font-normal text-muted-foreground">Buka loket untuk memanggil pasien</DropdownMenuLabel>
        )}
        <DropdownMenuItem className="text-xs" onSelect={() => aksi.onDetail(a)}>
          <Eye aria-hidden="true" />
          Lihat detail
        </DropdownMenuItem>
        {alamatKunjungan && (
          <DropdownMenuItem className="text-xs" asChild>
            <Link href={alamatKunjungan}>
              <FolderOpen aria-hidden="true" />
              Buka kunjungan
            </Link>
          </DropdownMenuItem>
        )}
        {melayani && (panggil || ulang) && (
          <DropdownMenuItem className="text-xs" disabled={terkunci || tanpaLoket} onSelect={() => aksi.onPanggil(a)}>
            {ulang ? <BellRing aria-hidden="true" /> : <PhoneCall aria-hidden="true" />}
            {ulang ? "Panggil ulang" : "Panggil ke loket"}
          </DropdownMenuItem>
        )}
        {melayani && respon && (
          <DropdownMenuItem className="text-xs" disabled={terkunci || tanpaLoket} onSelect={() => aksi.onRespon(a)}>
            <UserCheck aria-hidden="true" />
            {ulang ? "Respon kedatangan" : "Lanjutkan pendaftaran"}
          </DropdownMenuItem>
        )}
        {henti && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" className="text-xs" disabled={terkunci} onSelect={() => aksi.onHentikan(a)}>
              <XCircle aria-hidden="true" />
              {henti}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
