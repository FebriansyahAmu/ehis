"use client";

// Kartu peserta JKN hasil cek kepesertaan — identitas (nama + No. kartu + status) di atas, atribut
// kepesertaan (jenis · hak kelas · berlaku s/d · FKTP) dalam grid, lalu daftar pemeriksaan otomatis:
// status peserta, nama vs rekam medis, No. kartu vs jaminan tersimpan. Tiap pemeriksaan = ikon +
// teks (warna bukan satu-satunya penanda).

import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, CircleX, Info, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { cn } from "@/lib/ui/utils";
import type { BpjsData } from "../sep/sepTypes";
import { fmtTanggalPanjang } from "../kecelakaan/kecelakaanWaktu";
import { digitsOnly, groupDigits, isFullNoKartu, normName } from "./penjaminConfig";

type NadaCek = "ok" | "warn" | "bad" | "info";

const CEK: Record<NadaCek, { Ikon: LucideIcon; ikon: string; teks: string }> = {
  ok: { Ikon: CircleCheck, ikon: "text-emerald-600", teks: "text-slate-700" },
  warn: { Ikon: CircleAlert, ikon: "text-amber-600", teks: "text-amber-900" },
  bad: { Ikon: CircleX, ikon: "text-rose-600", teks: "text-rose-800" },
  info: { Ikon: Info, ikon: "text-sky-600", teks: "text-slate-700" },
};

function Cek({ nada, children }: { nada: NadaCek; children: ReactNode }) {
  const c = CEK[nada];
  return (
    <li className="flex items-start gap-2">
      <c.Ikon aria-hidden="true" className={cn("mt-0.5 size-3.5 shrink-0", c.ikon)} />
      <span className={cn("text-xs leading-snug", c.teks)}>{children}</span>
    </li>
  );
}

function Atribut({ label, children, lebar }: { label: string; children: ReactNode; lebar?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", lebar && "col-span-full")}>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-xs font-medium text-slate-900 wrap-break-word">{children}</dd>
    </div>
  );
}

export function KartuPeserta({
  data, patientName, savedNoKartu,
}: {
  data: BpjsData;
  patientName: string;
  /** No. kartu tersimpan pasien (bisa termasker → tidak dibandingkan). */
  savedNoKartu: string;
}) {
  const aktif = data.status === "Aktif";
  const namaCocok = normName(data.nama) === normName(patientName);
  const tersimpan = isFullNoKartu(savedNoKartu) ? digitsOnly(savedNoKartu) : "";

  return (
    <Card
      aria-label={`Peserta JKN ${data.nama}`}
      className={cn(KARTU, "gap-3 rounded-xl p-4 shadow-xs motion-safe:animate-[fade-in_0.2s_ease_backwards]")}
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{data.nama}</p>
          <p className="text-sm tracking-wide text-slate-700 tabular-nums">
            <span className="sr-only">No. kartu </span>
            {groupDigits(data.noKartu)}
          </p>
        </div>
        <BadgeNada tone={aktif ? "emerald" : "rose"} titik>
          {aktif ? "Peserta aktif" : "Tidak aktif"}
        </BadgeNada>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg bg-slate-50 p-3 @lg:grid-cols-3">
        <Atribut label="Jenis peserta">{data.jenis}</Atribut>
        <Atribut label="Hak kelas">{data.kelas}</Atribut>
        <Atribut label="Berlaku sampai">{fmtTanggalPanjang(data.berlakuSd)}</Atribut>
        <Atribut label="FKTP" lebar>{data.fktp}</Atribut>
      </dl>

      <div>
        <h4 className="text-[11px] font-medium text-slate-600">Pemeriksaan otomatis</h4>
        <ul className="mt-1.5 flex flex-col gap-1.5">
          {aktif ? (
            <Cek nada="ok">Peserta aktif — SEP dapat diterbitkan.</Cek>
          ) : (
            <Cek nada="bad">Peserta tidak aktif — SEP berisiko ditolak. Konfirmasi ke supervisor sebelum lanjut.</Cek>
          )}
          {namaCocok ? (
            <Cek nada="ok">Nama sesuai data rekam medis.</Cek>
          ) : (
            <Cek nada="warn">
              Nama di kartu berbeda dengan rekam medis (<span className="font-semibold">{patientName}</span>). Pastikan pasiennya sama.
            </Cek>
          )}
          {!tersimpan ? (
            <Cek nada="info">Belum ada No. kartu tersimpan — kartu ini menjadi jaminan utama pasien.</Cek>
          ) : tersimpan === digitsOnly(data.noKartu) ? (
            <Cek nada="ok">Sama dengan No. kartu tersimpan.</Cek>
          ) : (
            <Cek nada="warn">
              Berbeda dari No. kartu tersimpan (<span className="tabular-nums">{groupDigits(tersimpan)}</span>) — kartu ini
              menggantikannya sebagai jaminan utama.
            </Cek>
          )}
        </ul>
      </div>
    </Card>
  );
}
