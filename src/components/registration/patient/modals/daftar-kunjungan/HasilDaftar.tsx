"use client";

// Layar hasil sesudah kunjungan tersimpan (di dalam dialog yang sama): status + nomor penting
// (No. kunjungan, No. SEP — bisa disalin) + aksi lanjut: Cetak SEP · Buka kunjungan · Selesai.
// SEP gagal terbit (ditangguhkan) → catatan amber dengan arah ke tab Ubah Penjamin.

import Link from "next/link";
import { ArrowRight, CircleCheck, Printer, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { fmtTanggal } from "@/components/registration/patient/dasbor/dasborShared";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { PENJAMIN_CFG } from "../../config";
import { NomorPoli } from "./NomorPoli";

const UNIT: Record<string, string> = { IGD: "IGD", RawatJalan: "Rawat jalan", RawatInap: "Rawat inap" };

function Baris({ label, nilai, salin }: { label: string; nilai: string; salin?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-0.5 text-sm font-medium text-slate-900 tabular-nums wrap-break-word">
        {nilai}
        {salin && <CopyValueButton value={nilai} label={salin} />}
      </dd>
    </div>
  );
}

export function HasilDaftar({
  hasil, dokter, onCetak, onSelesai,
}: {
  hasil: KunjunganDTO;
  dokter: string;
  onCetak: () => void;
  onSelesai: () => void;
}) {
  const sep = hasil.sep;
  const booking = hasil.statusAntrean === "Booked";
  const tanggal = fmtTanggal(localYmd(hasil.waktuKunjungan));
  const lokasi = hasil.poli ?? UNIT[hasil.unit] ?? hasil.unit;
  const penjamin = PENJAMIN_CFG[hasil.penjaminTipe as keyof typeof PENJAMIN_CFG]?.label ?? hasil.penjaminTipe;

  return (
    <div className="flex flex-col gap-4">
      <div role="status" className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-200 ring-inset">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
          <CircleCheck className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-emerald-950">{booking ? "Booking tersimpan" : "Kunjungan terdaftar"}</p>
          <p className="text-xs text-emerald-900">
            {hasil.pasien.nama} · {lokasi}
            {booking && ` · ${tanggal}`}
            {sep?.noSep ? " · SEP terbit" : ""}
            {hasil.unit === "RawatInap" && hasil.status === "InService" && " · Langsung tercatat dirawat di bednya"}
          </p>
        </div>
      </div>

      {hasil.nomorAntrean && (
        <NomorPoli
          nomor={hasil.nomorAntrean}
          poli={lokasi}
          nama={hasil.pasien.nama}
          noRm={hasil.pasien.noRm}
          dokter={dokter || null}
          tanggal={tanggal}
          booking={booking}
          penjamin={penjamin}
          kodebooking={hasil.kodebooking}
        />
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200/70 ring-inset @lg:grid-cols-4">
        <Baris label="No. kunjungan" nilai={hasil.noKunjungan} salin="No. kunjungan" />
        <Baris label="No. RM" nilai={hasil.pasien.noRm} />
        <Baris label="Penjamin" nilai={penjamin} />
        {sep?.noSep ? <Baris label="No. SEP" nilai={sep.noSep} salin="No. SEP" /> : <Baris label="Unit" nilai={lokasi} />}
        {hasil.kodebooking && <Baris label="Kode booking" nilai={hasil.kodebooking} salin="Kode booking" />}
      </dl>

      {hasil.sepError && (
        <Catatan nada="amber" ikon={TriangleAlert} judul={`SEP belum terbit · kode ${hasil.sepError.code}`}>
          {hasil.sepError.message} Kunjungan tetap terdaftar — terbitkan SEP dari tab Ubah Penjamin di detail kunjungan.
        </Catatan>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {sep?.noSep && (
          <Button type="button" size="xs" onClick={onCetak} className={SENTUH}>
            <Printer aria-hidden="true" />
            Cetak SEP
          </Button>
        )}
        <Button asChild size="xs" variant={sep?.noSep ? "outline" : "default"} className={cn(SENTUH, sep?.noSep && "bg-white")}>
          <Link href={`/ehis-registration/pasien/${encodeURIComponent(hasil.pasien.noRm)}/kunjungan/${hasil.id}`}>
            Buka kunjungan
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
        <Button type="button" size="xs" variant="ghost" onClick={onSelesai} className={SENTUH}>
          Selesai
        </Button>
      </div>
    </div>
  );
}
