"use client";

// Kepala tab Rencana Asuhan: kepatuhan "disusun ≤ 24 jam sejak masuk" (PAP 1.1) + 4 ubin
// ringkasan (masalah aktif · capaian sasaran bermeter · perlu verifikasi DPJP · lewat batas).

import { CalendarClock, CircleAlert, ClipboardList, ShieldAlert, Target } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/ui/utils";
import { fmtTglJam } from "../../riLandingShared";
import type { Kepatuhan24, ringkasan } from "./carePlanShared";

type Ringkas = ReturnType<typeof ringkasan>;

function Ubin({
  icon: Icon, label, nilai, catatan, nada = "netral", children,
}: {
  icon: typeof Target;
  label: string;
  nilai: ReactNode;
  catatan?: ReactNode;
  nada?: "netral" | "amber" | "merah";
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl px-3.5 py-3 ring-1",
        nada === "amber" ? "bg-amber-50/70 ring-amber-200" : nada === "merah" ? "bg-red-50/60 ring-red-200" : "bg-white ring-slate-200",
      )}
    >
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
        <Icon aria-hidden="true" className={cn("size-3.5", nada === "amber" ? "text-amber-700" : nada === "merah" ? "text-red-700" : "text-slate-400")} />
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{nilai}</p>
      {children}
      {catatan && <p className="mt-0.5 text-[11px] text-slate-500">{catatan}</p>}
    </div>
  );
}

function MeterCapaian({ r }: { r: Ringkas }) {
  const belum = r.sasaran - r.tercapai - r.sebagian;
  const seg = [
    { n: r.tercapai, cls: "bg-emerald-500" },
    { n: r.sebagian, cls: "bg-amber-400" },
    { n: belum, cls: "bg-slate-300" },
  ].filter((s) => s.n > 0);
  return (
    <div
      role="img"
      aria-label={r.sasaran === 0 ? "Belum ada sasaran" : `${r.tercapai} tercapai, ${r.sebagian} tercapai sebagian, ${belum} belum tercapai`}
      className="mt-1.5 flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100"
    >
      {seg.map((s, i) => (
        <span key={i} className={cn("h-full first:rounded-l-full last:rounded-r-full", s.cls)} style={{ flexGrow: s.n, flexBasis: 0 }} />
      ))}
    </div>
  );
}

function ChipKepatuhan({ k }: { k: Kepatuhan24 | null }) {
  if (!k) return null;
  let isi: { cls: string; teks: string };
  switch (k.keadaan) {
    case "tepat":
      isi = { cls: "bg-emerald-50 text-emerald-900", teks: `Disusun ≤ 24 jam sejak masuk · ${fmtTglJam(new Date(k.disusunAt).toISOString())}` };
      break;
    case "terlambat":
      isi = { cls: "bg-amber-50 text-amber-900", teks: `Disusun > 24 jam sejak masuk · ${fmtTglJam(new Date(k.disusunAt).toISOString())}` };
      break;
    case "berjalan":
      isi = { cls: "bg-sky-50 text-sky-900", teks: `Belum disusun · sisa ${k.sisaJam} jam dari batas 24 jam` };
      break;
    default:
      isi = { cls: "bg-red-50 text-red-800", teks: "Belum disusun · lewat batas 24 jam sejak masuk" };
  }
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium", isi.cls)}>
      <CalendarClock aria-hidden="true" className="size-3.5" />
      {isi.teks}
    </span>
  );
}

export default function RingkasanRencana({ r, kepatuhan }: { r: Ringkas; kepatuhan: Kepatuhan24 | null }) {
  const pct = r.sasaran === 0 ? 0 : Math.round((r.tercapai / r.sasaran) * 100);
  return (
    <section aria-label="Ringkasan rencana asuhan" className="grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Rencana Asuhan Terintegrasi</h2>
          <p className="text-xs text-slate-500">Disusun seluruh PPA dari asesmen awal, sasaran terukur, diverifikasi DPJP setiap hari.</p>
        </div>
        <ChipKepatuhan k={kepatuhan} />
      </div>
      <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        <Ubin icon={ClipboardList} label="Masalah aktif" nilai={r.aktif} />
        <Ubin icon={Target} label="Sasaran tercapai" nilai={<>{r.tercapai}<span className="text-sm font-normal text-slate-400">/{r.sasaran}</span></>} catatan={r.sasaran ? `${pct}% · ${r.sebagian} sebagian` : "Belum ada sasaran"}>
          <MeterCapaian r={r} />
        </Ubin>
        <Ubin
          icon={ShieldAlert}
          label="Perlu verifikasi DPJP"
          nilai={r.verifikasi}
          nada={r.verifikasi > 0 ? "amber" : "netral"}
          catatan={r.verifikasi > 0 ? "Belum, kedaluwarsa > 24 jam, atau diubah" : "Semua masalah aktif terverifikasi"}
        />
        <Ubin
          icon={CircleAlert}
          label="Lewat batas waktu"
          nilai={r.lewat}
          nada={r.lewat > 0 ? "merah" : "netral"}
          catatan={r.lewat > 0 ? "Evaluasi & revisi sasaran" : "Tidak ada sasaran terlambat"}
        />
      </div>
    </section>
  );
}
