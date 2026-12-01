"use client";

// Tabel daftar pasien (halaman Pasien registrasi).
// • Nama = tombol pembuka pratinjau (Sheet); klik area baris lain juga membuka (peningkat mouse).
//   "Buka" = tautan langsung ke dasbor pasien.
// • Kolom: pasien (RM + penanda data) · lahir & NIK · penjamin primer · kunjungan terakhir · terdaftar.
//   Kunjungan aktif disorot emerald; data draf / tak dikenal ditandai amber (teks, bukan warna saja).
// • Wadah sempit (@max-4xl): header disembunyikan, baris jadi kartu berlabel (data-label).
// Komponen shadcn: Button · Badge (BadgeNada).

import { useId, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { DOT } from "@/components/bpjs/shared/badge";
import type { PatientListItemDTO } from "@/lib/api/patients";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import {
  PENJAMIN,
  STATUS_KUNJUNGAN,
  UNIT,
  angka,
  fmtTanggalKalender,
  hrefPasien,
  inisial,
  labelUmur,
  namaTampil,
  penjaminPrimer,
  perluDilengkapi,
  terdaftarHariIni,
  waktuRelatif,
} from "./pasienListShared";

const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle group-last:border-b-0",
  "@max-4xl:border-0 @max-4xl:p-0 @max-4xl:before:mb-0.5 @max-4xl:before:block @max-4xl:before:text-[11px] @max-4xl:before:text-muted-foreground @max-4xl:before:content-[attr(data-label)]",
);
const TH = "border-b border-slate-100 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground";
const BARIS = cn(
  "group cursor-pointer transition-colors hover:bg-slate-50/80",
  "@max-4xl:grid @max-4xl:grid-cols-2 @max-4xl:gap-x-3 @max-4xl:gap-y-2.5 @max-4xl:rounded-xl @max-4xl:bg-slate-50 @max-4xl:p-3",
);
/** Nama pasien = Button shadcn varian link (bukan tombol kotak) — nama panjang boleh membungkus. */
const TAUTAN_NAMA =
  "h-auto min-h-6 w-fit justify-start p-0 text-left text-xs font-semibold whitespace-normal text-foreground hover:text-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1";

const klikBaris = (buka: () => void) => (e: MouseEvent<HTMLTableRowElement>) => {
  if ((e.target as HTMLElement).closest("a, button")) return;
  buka();
};

export function AvatarPasien({ p, besar = false }: { p: Pick<PatientListItemDTO, "nama" | "gender">; besar?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold",
        besar ? "size-11 text-sm" : "size-8 text-[11px]",
        p.gender === "P" ? "bg-rose-50 text-rose-800" : "bg-sky-50 text-sky-800",
      )}
    >
      {inisial(p.nama)}
    </span>
  );
}

/** Penanda data pasien yang perlu perhatian loket. */
export function PenandaPasien({ p }: { p: Pick<PatientListItemDTO, "isAnonim" | "dataLengkap" | "isWna"> }) {
  if (!p.isAnonim && p.dataLengkap && !p.isWna) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {p.isAnonim && <BadgeNada tone="amber">Tak dikenal</BadgeNada>}
      {!p.isAnonim && perluDilengkapi(p) && <BadgeNada tone="amber">Data belum lengkap</BadgeNada>}
      {p.isWna && <BadgeNada tone="slate">WNA</BadgeNada>}
    </span>
  );
}

function SelKunjungan({ p, sekarang }: { p: PatientListItemDTO; sekarang: Date }) {
  const k = p.kunjungan;
  if (!k?.terakhir) return <span className="text-muted-foreground">Belum pernah berkunjung</span>;
  const st = STATUS_KUNJUNGAN[k.terakhir.status] ?? { label: k.terakhir.status, tone: "slate" as const, aktif: false };
  const unit = UNIT[k.terakhir.unit] ?? k.terakhir.unit;
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex min-w-0 items-center gap-1.5">
        <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", DOT[st.tone])} />
        <span className={cn("truncate", st.aktif ? "font-medium text-emerald-900" : undefined)}>
          {unit}
          {k.terakhir.poli ? ` · ${k.terakhir.poli}` : ""}
        </span>
      </span>
      <span className="text-[11px] text-muted-foreground tabular-nums">
        <span className={cn(st.aktif && st.tone === "emerald" && "text-emerald-800", st.aktif && st.tone === "amber" && "text-amber-800", st.tone === "rose" && "text-rose-800")}>
          {st.label}
        </span>{" "}
        · <time dateTime={k.terakhir.waktu}>{waktuRelatif(k.terakhir.waktu, sekarang)}</time>
        {k.total > 1 && ` · ${angka(k.total)} kunjungan`}
      </span>
    </span>
  );
}

export default function TabelPasien({
  rows,
  caption,
  onPratinjau,
}: {
  rows: readonly PatientListItemDTO[];
  caption: string;
  onPratinjau: (p: PatientListItemDTO) => void;
}) {
  const id = useId();
  const sekarang = new Date();

  return (
    <div className="@container">
      <div
        role="region"
        tabIndex={0}
        aria-labelledby={`${id}-caption`}
        className="relative max-h-[min(44rem,70dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs @max-4xl:block">
          <caption id={`${id}-caption`} className="sr-only">
            {caption}
          </caption>
          <thead className="sticky top-0 z-10 bg-white @max-4xl:hidden">
            <tr>
              <th scope="col" className={TH}>
                Pasien
              </th>
              <th scope="col" className={TH}>
                Lahir &amp; NIK
              </th>
              <th scope="col" className={TH}>
                Penjamin
              </th>
              <th scope="col" className={TH}>
                Kunjungan terakhir
              </th>
              <th scope="col" className={TH}>
                Terdaftar
              </th>
              <th scope="col" className={TH}>
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody className="@max-4xl:flex @max-4xl:flex-col @max-4xl:gap-2">
            {rows.map((p) => {
              const pj = penjaminPrimer(p);
              const pjInfo = pj ? (PENJAMIN[pj.tipe] ?? { label: pj.tipe, tone: "slate" as const }) : PENJAMIN.Umum;
              const dilayani = (p.kunjungan?.aktif ?? 0) > 0;
              const baru = terdaftarHariIni(p.createdAt, sekarang);
              return (
                <tr key={p.id} onClick={klikBaris(() => onPratinjau(p))} className={cn(BARIS, dilayani && "bg-emerald-50/40 @max-4xl:bg-emerald-50/60")}>
                  <th scope="row" className={cn(SEL, "font-normal @max-4xl:col-span-2 @max-4xl:before:hidden")}>
                    <span className="flex min-w-0 items-start gap-2.5">
                      <span className="relative mt-0.5">
                        <AvatarPasien p={p} />
                        {dilayani && <span aria-hidden="true" className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <Button type="button" variant="link" size="xs" onClick={() => onPratinjau(p)} aria-haspopup="dialog" className={TAUTAN_NAMA}>
                          {namaTampil(p)}
                        </Button>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          RM {p.noRm}
                          {dilayani && <span className="sr-only">, sedang dilayani</span>}
                        </span>
                        <PenandaPasien p={p} />
                      </span>
                    </span>
                  </th>
                  <td data-label="Lahir & NIK" className={SEL}>
                    <span className="flex flex-col gap-0.5 tabular-nums">
                      <span className="whitespace-nowrap">
                        {p.gender === "P" ? "Perempuan" : "Laki-laki"} · {labelUmur(p, sekarang)}
                      </span>
                      <span className="text-[11px] whitespace-nowrap text-muted-foreground">
                        {fmtTanggalKalender(p.tanggalLahir)}
                        {p.nikMasked ? ` · ${p.nikMasked}` : p.isWna ? " · paspor" : ""}
                      </span>
                    </span>
                  </td>
                  <td data-label="Penjamin" className={SEL}>
                    <span className="flex flex-col items-start gap-0.5">
                      <BadgeNada tone={pjInfo.tone}>{pjInfo.label}</BadgeNada>
                      {pj?.kelas && <span className="text-[11px] text-muted-foreground tabular-nums">Kelas {pj.kelas}</span>}
                    </span>
                  </td>
                  <td data-label="Kunjungan terakhir" className={cn(SEL, "@max-4xl:col-span-2")}>
                    <SelKunjungan p={p} sekarang={sekarang} />
                  </td>
                  <td data-label="Terdaftar" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
                    {baru ? <span className="font-medium text-sky-800">Hari ini</span> : fmtTanggalKalender(localYmd(p.createdAt))}
                  </td>
                  <td className={cn(SEL, "text-right @max-4xl:col-span-2 @max-4xl:before:hidden @max-4xl:text-left")}>
                    <Button asChild variant="outline" size="xs" className={cn("bg-white", SENTUH)}>
                      <Link href={hrefPasien(p.id)}>
                        Buka<span className="sr-only"> dasbor {namaTampil(p)}</span>
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
