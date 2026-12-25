"use client";

import type { PasienAdmisi } from "@/lib/billing/depositMock";

const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export default function AdmisiResultRow({ pasien, onSelect }: { pasien: PasienAdmisi; onSelect: () => void }) {
  const { nama, noRM, gender, age } = pasien.pasien;

  return (
    <article className="relative flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-white px-3 py-2.5 shadow-xs ring-1 ring-slate-200 transition-shadow hover:ring-amber-400">
      <div className="min-w-0 flex-1 basis-56">
        <h4 className="text-sm font-semibold text-slate-900">
          <button
            type="button"
            onClick={onSelect}
            className="rounded-sm text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {nama}
          </button>
        </h4>
        <p className="text-xs text-muted-foreground tabular-nums">
          No. RM {noRM} · {gender} · {age} th
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {pasien.noKunjungan} · {pasien.kelas} · {pasien.penjamin.nama}
        </p>
      </div>
      <p className="text-right text-xs text-muted-foreground tabular-nums">
        Terdaftar
        <time dateTime={pasien.terdaftarPada} className="block font-medium text-slate-900">
          {WAKTU.format(new Date(pasien.terdaftarPada))}
        </time>
      </p>
    </article>
  );
}
