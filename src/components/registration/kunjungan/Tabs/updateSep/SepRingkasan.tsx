"use client";

// Kartu ringkasan SEP tersimpan (No. SEP besar + salin, status, jenis pelayanan, data inti) dan
// kartu "Dikelola di tab lain" — bagian SEP yang TIDAK diubah di tab ini punya pintu sendiri:
// rujukan → Surat Rujukan · jaminan kecelakaan → Data Kecelakaan · cetak → Cetak Dokumen ·
// tanggal pulang rawat inap → hub BPJS (Update tanggal pulang).

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck, Car, FileText, Printer, ShieldCheck, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/bpjs/shared/CopyButton";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { RujukanDTO, SepDTO } from "@/lib/schemas/kunjungan";
import { cn } from "@/lib/ui/utils";
import type { KunjunganTabId } from "../../KunjunganTabs";
import { LAKA_LABEL, type LakaLantas } from "../kecelakaan/kecelakaanTypes";
import { fmtTanggalPanjang } from "../kecelakaan/kecelakaanWaktu";
import { JNS_LABEL, KLS_HAK_LABEL, STATUS_SEP, TUJUAN_LABEL, labelDx } from "./updateSepTypes";
import { getIcdName } from "../rujukan/rujukanTypes";

const fmtWaktu = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-xs text-slate-900 wrap-break-word">{children}</dd>
    </div>
  );
}

export function KartuSep({ sep }: { sep: SepDTO }) {
  const ranap = sep.jnsPelayanan === "RawatInap";
  const status = STATUS_SEP[sep.status] ?? { label: sep.status, tone: "slate" as const };
  const diubah = sep.updatedAt && sep.updatedAt !== sep.createdAt;
  return (
    <Card className={cn(KARTU, "gap-4 rounded-xl p-4 shadow-xs")}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
          <ShieldCheck className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-muted-foreground">No. SEP</p>
          <div className="flex flex-wrap items-center gap-1">
            <p className="text-lg font-semibold tracking-wide text-slate-900 tabular-nums">{sep.noSep ?? "—"}</p>
            {sep.noSep && <CopyButton value={sep.noSep} label="No. SEP" />}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <BadgeNada tone={status.tone} titik>{status.label}</BadgeNada>
          <BadgeNada tone={ranap ? "cyan" : "sky"}>{JNS_LABEL[sep.jnsPelayanan] ?? sep.jnsPelayanan}</BadgeNada>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @md:grid-cols-3 @3xl:grid-cols-4">
        <Baris label="Tanggal SEP">{fmtTanggalPanjang(sep.tglSep)}</Baris>
        <Baris label="No. kartu">
          <span className="tabular-nums">{sep.noKartu}</span>
        </Baris>
        <Baris label="Hak kelas">{sep.klsRawatHak ? KLS_HAK_LABEL[sep.klsRawatHak] ?? sep.klsRawatHak : "—"}</Baris>
        {!ranap && <Baris label="Poli tujuan">{sep.poliTujuan || "—"}</Baris>}
        {!ranap && <Baris label="Tujuan kunjungan">{TUJUAN_LABEL[sep.tujuanKunj] ?? sep.tujuanKunj}</Baris>}
        <Baris label="Diagnosa awal">{sep.diagAwal ? labelDx({ code: sep.diagAwal, name: getIcdName(sep.diagAwal) }) : "—"}</Baris>
        <Baris label="No. MR">
          <span className="tabular-nums">{sep.noMr || "—"}</span>
        </Baris>
        <Baris label={diubah ? "Terakhir diubah" : "Diterbitkan"}>
          {fmtWaktu(diubah ? sep.updatedAt : sep.createdAt)}
          {sep.userPembuat && !diubah && <span className="text-muted-foreground"> · {sep.userPembuat}</span>}
        </Baris>
      </dl>
    </Card>
  );
}

function Terkait({
  ikon: Ikon, judul, isi, aksi,
}: {
  ikon: LucideIcon;
  judul: string;
  isi: ReactNode;
  aksi: ReactNode;
}) {
  return (
    <li className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
      <Ikon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-slate-500" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-900">{judul}</p>
        <p className="text-[11px] text-muted-foreground wrap-break-word">{isi}</p>
      </div>
      {aksi}
    </li>
  );
}

export function KartuTerkait({
  sep, rujukan, onNavigate, bolehHubBpjs,
}: {
  sep: SepDTO;
  rujukan: RujukanDTO | null;
  onNavigate?: (id: KunjunganTabId) => void;
  bolehHubBpjs: boolean;
}) {
  const ranap = sep.jnsPelayanan === "RawatInap";
  const laka = LAKA_LABEL[sep.lakaLantas as LakaLantas] ?? sep.lakaLantas;
  const pindah = (tab: KunjunganTabId, label: string) =>
    onNavigate ? (
      <Button type="button" variant="ghost" size="xs" onClick={() => onNavigate(tab)} className={cn(SENTUH, "shrink-0 text-emerald-800 hover:bg-emerald-50")}>
        {label}
        <ArrowRight aria-hidden="true" />
      </Button>
    ) : null;

  return (
    <Card className={cn(KARTU, "gap-3 rounded-xl p-4 shadow-xs")}>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Dikelola di tab lain</h3>
        <p className="text-[11px] text-muted-foreground">Bagian SEP ini diubah lewat pintunya masing-masing.</p>
      </div>
      <ul className="flex flex-col divide-y divide-slate-100">
        <Terkait
          ikon={FileText}
          judul="Rujukan"
          isi={rujukan ? `${rujukan.noRujukan}${rujukan.diagnosaKode ? ` · ${rujukan.diagnosaKode}` : ""}` : "Belum ada rujukan tertaut"}
          aksi={pindah("rujukan", "Surat Rujukan")}
        />
        <Terkait
          ikon={Car}
          judul="Jaminan kecelakaan"
          isi={sep.noLp ? `${laka} · LP ${sep.noLp}` : laka}
          aksi={pindah("kecelakaan", "Data Kecelakaan")}
        />
        <Terkait ikon={Printer} judul="Cetak SEP" isi="Lembar SEP sesuai format BPJS" aksi={pindah("cetak", "Cetak Dokumen")} />
        {ranap && sep.noSep && (
          <Terkait
            ikon={CalendarCheck}
            judul="Tanggal pulang"
            isi="Dikirim lewat hub BPJS setelah pasien pulang."
            aksi={
              bolehHubBpjs ? (
                <Button asChild variant="ghost" size="xs" className={cn(SENTUH, "shrink-0 text-emerald-800 hover:bg-emerald-50")}>
                  <Link href={`/ehis-bpjs/vclaim/sep?tab=update-tgl&update=${encodeURIComponent(sep.noSep)}`}>
                    Hub BPJS
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              ) : null
            }
          />
        )}
      </ul>
    </Card>
  );
}
