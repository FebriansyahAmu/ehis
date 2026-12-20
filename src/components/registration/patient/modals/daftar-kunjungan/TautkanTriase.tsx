"use client";

// Detail IGD → "Triase sebelum pendaftaran": pasien yang sudah ditriase perawat IGD sebelum datang ke
// loket. Daftar triase BELUM TERTAUT pada satu hari (bawaan hari ini; Kemarin / pilih tanggal lain),
// milik pasien ini & nama yang sama/mirip di atas. Memilih satu → saat kunjungan didaftarkan, server
// menautkan triase itu ke kunjungan (stamp sekali) dan level triase kunjungan ikut triase tersebut.
// Triase milik pasien lain (No. RM berbeda) tidak dapat dipilih.
// Komponen shadcn: RadioGroup · Button · Skeleton · Popover (PilihTanggal).

import { useMemo, useState } from "react";
import { Check, ClipboardCheck, Link2Off } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { Segmen } from "@/components/shared/landing/Segmen";
import { listTriaseUntukLoket, type TriasePraDTO } from "@/lib/api/triase";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { useMuat } from "./daftarShared";
import { TRIASE_OPTS } from "./config";

type Cocok = "milik" | "sama" | "mirip" | "lain" | null;

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z\s]/g, " ").replace(/\s+/g, " ").trim();

/** Kecocokan triase dengan pasien yang didaftarkan. "lain" = milik pasien lain (tak bisa dipilih). */
function cocok(t: TriasePraDTO, patientId: string, patientNama: string): Cocok {
  if (t.pasienId) return t.pasienId === patientId ? "milik" : "lain";
  const a = norm(t.namaPasien);
  const b = norm(patientNama);
  if (!a || !b) return null;
  if (a === b) return "sama";
  const kata = new Set(b.split(" ").filter((w) => w.length >= 3));
  return a.split(" ").some((w) => w.length >= 3 && kata.has(w)) ? "mirip" : null;
}

const URUT_COCOK: Record<string, number> = { milik: 0, sama: 1, mirip: 2, null: 3, lain: 4 };

const TAG: Record<Exclude<Cocok, null>, { label: string; kelas: string }> = {
  milik: { label: "Pasien ini", kelas: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  sama: { label: "Nama sama", kelas: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  mirip: { label: "Nama mirip", kelas: "bg-amber-50 text-amber-800 ring-amber-200" },
  lain: { label: "Pasien lain", kelas: "bg-slate-100 text-slate-600 ring-slate-200" },
};

const fmtWaktu = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Ringkasan satu baris triase terpilih (ditampilkan di ringkasan & saat tanggal diganti). */
export function ketTriase(t: TriasePraDTO): string {
  return `${t.triageLevel} · ${t.namaPasien} · ${fmtWaktu(t.waktuTriase)}`;
}

export function TautkanTriase({
  id, patientId, patientNama, value, ket, onPilih,
}: {
  id: string;
  patientId: string;
  patientNama: string;
  /** triaseId terpilih. */
  value: string | undefined;
  /** Ringkasan triase terpilih (tetap tampil walau tanggal daftar diganti). */
  ket: string | undefined;
  onPilih: (t: TriasePraDTO | null) => void;
}) {
  // Hari ini & kemarin dibekukan sekali per dialog (render harus murni); kemarin lewat setDate agar aman DST.
  const [{ hariIni, kemarin }] = useState(() => {
    const n = new Date();
    const k = new Date(n);
    k.setDate(n.getDate() - 1);
    return { hariIni: localYmd(n), kemarin: localYmd(k) };
  });
  const [tanggal, setTanggal] = useState(hariIni);
  const res = useMuat(`triase-igd:${tanggal}:${patientId}`, (s) => listTriaseUntukLoket(tanggal, patientId, s));

  const rows = useMemo(
    () =>
      (res.data ?? [])
        .map((t) => ({ t, c: cocok(t, patientId, patientNama) }))
        .sort((a, b) => URUT_COCOK[String(a.c)] - URUT_COCOK[String(b.c)]),
    [res.data, patientId, patientNama],
  );
  const terlihat = !!value && rows.some((r) => r.t.id === value);
  const judulId = `${id}-judul`;

  return (
    <div id={id} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1.5">
        <div className="min-w-0 flex-1 basis-56">
          <p id={judulId} className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
            <ClipboardCheck aria-hidden="true" className="size-3.5 text-slate-500" />
            Triase sebelum pendaftaran <span className="font-normal text-muted-foreground">(opsional)</span>
          </p>
          <p className="text-[11px] text-muted-foreground">Pasien yang sudah ditriase perawat IGD — pilih agar tersambung ke kunjungan ini.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Segmen
            label="Tanggal triase"
            value={tanggal === hariIni ? "hari" : tanggal === kemarin ? "kemarin" : "lain"}
            onChange={(v) => setTanggal(v === "kemarin" ? kemarin : hariIni)}
            opsi={[{ value: "hari", label: "Hari ini" }, { value: "kemarin", label: "Kemarin" }]}
          />
          <PilihTanggal
            id={`${id}-tanggal`}
            value={tanggal}
            onChange={(v) => setTanggal(v)}
            max={hariIni}
            hariIni={hariIni}
            describedBy={judulId}
            className="h-6 w-36 text-xs"
          />
        </div>
      </div>

      {value && !terlihat && ket && (
        <p className="flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-900">
          <Check aria-hidden="true" className="size-3.5 text-emerald-700" />
          <span className="min-w-0 flex-1">Tertaut: <span className="font-medium tabular-nums">{ket}</span></span>
          <Button type="button" variant="ghost" size="xs" onClick={() => onPilih(null)} className="text-slate-700">
            <Link2Off aria-hidden="true" /> Lepas
          </Button>
        </p>
      )}

      {res.memuat ? (
        <div className="grid gap-1.5 @md:grid-cols-2" aria-busy="true" aria-label="Memuat triase">
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="hidden h-14 rounded-lg @md:block" />
        </div>
      ) : res.galat ? (
        <p className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
          Daftar triase gagal dimuat.
          <Button type="button" variant="outline" size="xs" onClick={res.ulang}>Coba lagi</Button>
        </p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600">
          Tidak ada triase belum terdaftar pada {tanggal === hariIni ? "hari ini" : tanggal === kemarin ? "kemarin" : "tanggal ini"}.
        </p>
      ) : (
        <RadioGroup
          value={terlihat ? value : ""}
          onValueChange={(v) => onPilih(rows.find((r) => r.t.id === v)?.t ?? null)}
          aria-labelledby={judulId}
          className="grid gap-1.5 @md:grid-cols-2"
        >
          {rows.map(({ t, c }) => {
            const lvl = TRIASE_OPTS.find((o) => o.kode === t.triageLevel);
            const tag = c ? TAG[c] : null;
            return (
              <RadioGroupPrimitive.Item
                key={t.id}
                value={t.id}
                disabled={c === "lain"}
                className={cn(
                  "group/tt flex min-w-0 items-start gap-2 rounded-lg bg-white p-2.5 text-left ring-1 ring-slate-200 ring-inset transition-colors",
                  "hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                  "data-[state=checked]:bg-emerald-50/60 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-500",
                  "data-disabled:cursor-not-allowed data-disabled:opacity-60 data-disabled:hover:bg-white",
                )}
              >
                <span className="flex w-8 shrink-0 flex-col items-center gap-0.5 pt-0.5">
                  <span aria-hidden="true" className={cn("size-2.5 rounded-full", lvl?.titik ?? "bg-slate-400")} />
                  <span className="text-[11px] font-semibold tabular-nums">{t.triageLevel}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-slate-900">{t.namaPasien}</span>
                    {tag && <span className={cn("shrink-0 rounded px-1 py-px text-[10px] font-medium ring-1 ring-inset", tag.kelas)}>{tag.label}</span>}
                  </span>
                  <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                    {t.noRM ?? "Belum punya No. RM"} · {lvl?.nama ?? t.triageLevel} · {t.keluhanUtama}
                  </span>
                  <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                    <time dateTime={t.waktuTriase}>{fmtWaktu(t.waktuTriase)}</time> · {t.perawatTriase} · {t.caraMasuk}
                  </span>
                </span>
                <Check aria-hidden="true" className="hidden size-3.5 shrink-0 text-emerald-700 group-data-[state=checked]/tt:block" />
              </RadioGroupPrimitive.Item>
            );
          })}
        </RadioGroup>
      )}

      {value && terlihat && (
        <div className="flex flex-wrap items-center gap-x-2">
          <p className="text-[11px] text-emerald-800">Level triase kunjungan mengikuti triase terpilih.</p>
          <Button type="button" variant="link" size="xs" onClick={() => onPilih(null)} className="h-6 px-0 text-[11px] font-normal text-muted-foreground hover:text-foreground">
            Lepas tautan triase
          </Button>
        </div>
      )}
    </div>
  );
}
