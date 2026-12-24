"use client";

import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { InputDiketik } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import {
  fmtTanggalPanjang,
  geserTanggal,
  sekarang,
  uraiJam,
} from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanWaktu";
import { batasBooking } from "@/lib/kunjungan/mendatang";
import { cn } from "@/lib/ui/utils";
import type { PropsDetail } from "./DetailUnit";
import { bisaPilihTanggal, mendatang, pindahTanggal, tanggalPertama } from "./tanggalBooking";

type Props = Pick<PropsDetail, "b" | "form" | "ubah" | "galat"> & { denganNomor: boolean; mulaiBesok: boolean };

export function WaktuKunjungan({ b, form, ubah, galat, denganNomor, mulaiBesok }: Props) {
  const hariIni = sekarang().ymd;
  const nanti = mendatang(form);
  const pilihTanggal = (tanggal: string) => ubah(pindahTanggal(form, tanggal));

  return (
    <div className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {bisaPilihTanggal(form.unit, denganNomor) ? (
        <TanggalBooking
          id={`${b}-tanggal`}
          value={form.tanggal}
          hariIni={hariIni}
          min={tanggalPertama(form.unit, mulaiBesok)}
          onChange={pilihTanggal}
        />
      ) : (
        <TanggalTerkunci tanggal={form.tanggal} />
      )}
      <InputDiketik
        id={`${b}-jam`}
        label={nanti ? "Jam rencana datang" : "Jam kedatangan"}
        wajib
        galatLuar={galat.jam}
        value={form.jam}
        onChange={(jam) => ubah({ jam })}
        urai={uraiJam}
        keTeks={(v) => v}
        placeholder="hh:mm"
        contoh="Ketik 24 jam, contoh 08:30"
        pratinjau={(v) => `Pukul ${v}`}
        pintasan={nanti ? [] : [{ label: "Sekarang", nilai: () => sekarang().hm }]}
        lebar="sm:w-24"
      />
    </div>
  );
}

function TanggalTerkunci({ tanggal }: { tanggal: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="text-[11px] font-medium text-slate-600">Tanggal pelayanan</p>
      <p className="flex h-9 items-center gap-2 rounded-lg bg-slate-50 px-3 text-sm text-slate-700 ring-1 ring-slate-200/70 ring-inset tabular-nums">
        <Lock aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        {fmtTanggalPanjang(tanggal)}
      </p>
      <p className="text-[11px] text-muted-foreground">Hari ini. Hanya rawat jalan yang bisa didaftarkan untuk hari lain.</p>
    </div>
  );
}

interface PropsTanggal {
  id: string;
  value: string;
  hariIni: string;
  min: string;
  onChange: (tanggal: string) => void;
}

function TanggalBooking({ id, value, hariIni, min, onChange }: PropsTanggal) {
  const pintasan = [
    { label: "Hari ini", tanggal: hariIni },
    { label: "Besok", tanggal: geserTanggal(hariIni, 1) },
  ].filter(({ tanggal }) => tanggal >= min);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-[11px] font-medium text-slate-600">
        Tanggal pelayanan
      </label>
      <div className="flex flex-wrap items-center gap-1.5">
        <PilihTanggal
          id={id}
          value={value}
          onChange={onChange}
          min={min}
          max={batasBooking(hariIni)}
          hariIni={hariIni}
          describedBy={`${id}-hint`}
          className="h-9 w-48"
        />
        {pintasan.map(({ label, tanggal }) => (
          <Button
            key={label}
            type="button"
            size="xs"
            variant={value === tanggal ? "secondary" : "ghost"}
            aria-pressed={value === tanggal}
            onClick={() => onChange(tanggal)}
            className={cn(SENTUH, "text-slate-700")}
          >
            {label}
          </Button>
        ))}
      </div>
      <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">
        {value > hariIni
          ? "Nomor antrean terbit untuk hari itu. Pasien check-in saat datang."
          : "Pilih tanggal lain untuk membuat booking."}
      </p>
    </div>
  );
}
