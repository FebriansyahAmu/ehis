"use client";

// Kartu satu MASALAH rencana asuhan: kepala (prioritas · status · asal · fase · rumusan) →
// daftar sasaran per PPA → kaki verifikasi DPJP HARIAN (STARKES PAP 1.2). Masalah teratasi /
// dibatalkan tertutup secara bawaan. Dialog dikelola induk; kartu hanya memancarkan aksi.

import { useState } from "react";
import {
  ChevronDown, CircleCheck, MoreHorizontal, Pencil, Plus, RotateCcw, ShieldAlert, ShieldCheck, Trash2, XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/ui/utils";
import { fmtTglJam, relatif } from "../../riLandingShared";
import { SENTUH } from "../../riUi";
import { LencanaStatus } from "./carePlanUi";
import SasaranRow from "./SasaranRow";
import {
  FASE_CFG, MASALAH_STATUS_CFG, PRIORITAS_CFG, SUMBER_CFG, keadaanVerifikasi,
  type CarePlanGoalDTO, type CarePlanMasalahDTO, type GoalStatusDTO, type MasalahStatusDTO, type PpaDTO,
} from "./carePlanShared";

export interface AksiMasalah {
  ubah: () => void;
  status: (s: MasalahStatusDTO) => void;
  hapus: () => void;
  verifikasi: (v: boolean) => void;
  tambahSasaran: () => void;
  ubahSasaran: (g: CarePlanGoalDTO) => void;
  hapusSasaran: (g: CarePlanGoalDTO) => void;
  capaian: (goalId: string, s: GoalStatusDTO) => void;
}

export default function MasalahCard({
  masalah: m, now, saringPpa, canVerify, bisaUbah, sibuk, aksi,
}: {
  masalah: CarePlanMasalahDTO;
  now: number;
  saringPpa: PpaDTO | "Semua";
  canVerify: boolean;
  bisaUbah: boolean;
  sibuk: boolean;
  aksi: AksiMasalah;
}) {
  const [buka, setBuka] = useState(m.status === "Aktif");
  const mst = MASALAH_STATUS_CFG[m.status];
  const Sumber = SUMBER_CFG[m.sumber].icon;
  const goals = saringPpa === "Semua" ? m.goals : m.goals.filter((g) => g.ppa === saringPpa);
  const tersembunyi = m.goals.length - goals.length;
  const tercapai = m.goals.filter((g) => g.status === "Tercapai").length;
  const judulId = `rat-masalah-${m.id}`;

  return (
    <Collapsible open={buka} onOpenChange={setBuka} asChild>
      <article
        aria-labelledby={judulId}
        className={cn(
          "rounded-xl bg-white shadow-xs ring-1 ring-slate-200",
          m.status !== "Aktif" && "bg-slate-50/60",
        )}
      >
        <header className="flex items-start gap-2 px-4 pt-3 pb-2.5">
          <CollapsibleTrigger asChild>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={buka ? "Tutup rincian masalah" : "Buka rincian masalah"}
              className={cn(SENTUH, "mt-0.5 text-slate-500")}
            >
              <ChevronDown className={cn("transition-transform motion-reduce:transition-none", !buka && "-rotate-90")} />
            </Button>
          </CollapsibleTrigger>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
              <LencanaStatus label={mst.label} badge={mst.badge} dot={mst.dot} />
              {m.prioritas && (
                <span className="inline-flex items-center gap-1">
                  <span aria-hidden="true" className={cn("size-1.5 rounded-full", PRIORITAS_CFG[m.prioritas].dot)} />
                  Prioritas {PRIORITAS_CFG[m.prioritas].label.toLowerCase()}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Sumber aria-hidden="true" className="size-3" />
                {SUMBER_CFG[m.sumber].label}
                {m.refKode && <span className="tabular-nums font-medium text-slate-700">· {m.refKode}</span>}
              </span>
              {m.fase && <span>{FASE_CFG[m.fase].label}</span>}
            </div>
            <h3 id={judulId} className={cn("mt-1 text-sm font-semibold leading-snug text-slate-900", m.status === "Batal" && "text-slate-500 line-through")}>
              {m.masalah}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              <span className="tabular-nums">{tercapai}/{m.goals.length}</span> sasaran tercapai · {m.pencatat} · {fmtTglJam(m.tanggalInput)}
            </p>
          </div>

          {bisaUbah && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button size="icon-xs" variant="ghost" aria-label="Aksi masalah" className={cn(SENTUH, "text-slate-500")} disabled={sibuk}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" data-accent="emerald" className="w-52">
                <DropdownMenuItem className="text-xs" onSelect={aksi.ubah}><Pencil /> Ubah masalah</DropdownMenuItem>
                {m.status === "Aktif" ? (
                  <>
                    <DropdownMenuItem className="text-xs" onSelect={() => aksi.status("Teratasi")}><CircleCheck /> Tandai teratasi</DropdownMenuItem>
                    <DropdownMenuItem className="text-xs" onSelect={() => aksi.status("Batal")}><XCircle /> Batalkan masalah</DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem className="text-xs" onSelect={() => aksi.status("Aktif")}><RotateCcw /> Aktifkan kembali</DropdownMenuItem>
                )}
                {canVerify && m.verified && (
                  <DropdownMenuItem className="text-xs" onSelect={() => aksi.verifikasi(false)}><ShieldAlert /> Batalkan verifikasi</DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-xs text-red-700 focus:text-red-700" onSelect={aksi.hapus}><Trash2 /> Hapus (salah input)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </header>

        <CollapsibleContent>
          <div className="@container border-t border-slate-100 px-4">
            {goals.length > 0 ? (
              <ul aria-label="Sasaran" className="divide-y divide-slate-100">
                {goals.map((g) => (
                  <SasaranRow
                    key={g.id}
                    goal={g}
                    now={now}
                    bisaUbah={bisaUbah && !sibuk}
                    onCapaian={(s) => aksi.capaian(g.id, s)}
                    onUbah={() => aksi.ubahSasaran(g)}
                    onHapus={() => aksi.hapusSasaran(g)}
                  />
                ))}
              </ul>
            ) : (
              <p className="py-3 text-xs text-slate-500">
                {tersembunyi > 0 ? "Tidak ada sasaran untuk PPA terpilih." : "Belum ada sasaran. Tambahkan sasaran terukur untuk tiap PPA yang terlibat."}
              </p>
            )}
            {tersembunyi > 0 && goals.length > 0 && (
              <p className="pb-2 text-[11px] text-slate-500">{tersembunyi} sasaran PPA lain disembunyikan saringan.</p>
            )}
            {bisaUbah && m.status === "Aktif" && (
              <div className="pb-3">
                <Button size="xs" variant="ghost" className="text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900" disabled={sibuk} onClick={aksi.tambahSasaran}>
                  <Plus /> Tambah sasaran
                </Button>
              </div>
            )}
          </div>
          <KakiVerifikasi masalah={m} now={now} canVerify={canVerify && bisaUbah} sibuk={sibuk} onVerifikasi={() => aksi.verifikasi(true)} />
        </CollapsibleContent>
      </article>
    </Collapsible>
  );
}

function KakiVerifikasi({
  masalah: m, now, canVerify, sibuk, onVerifikasi,
}: {
  masalah: CarePlanMasalahDTO;
  now: number;
  canVerify: boolean;
  sibuk: boolean;
  onVerifikasi: () => void;
}) {
  const k = keadaanVerifikasi(m, now);
  if (k === null) {
    if (!m.verified) return null;
    return (
      <p className="flex items-center gap-1.5 rounded-b-xl border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
        <ShieldCheck aria-hidden="true" className="size-3.5" /> Terakhir diverifikasi {m.verifiedBy} · {fmtTglJam(m.verifiedAt)}
      </p>
    );
  }
  const teks: Record<typeof k, string> = {
    terverifikasi: `Diverifikasi ${m.verifiedBy} · ${relatif(m.verifiedAt, now)}`,
    kedaluwarsa: `Verifikasi terakhir ${relatif(m.verifiedAt, now)} — perlu verifikasi hari ini`,
    diubah: "Sasaran diubah sesudah verifikasi — perlu verifikasi ulang",
    belum: "Belum diverifikasi DPJP",
  };
  const ok = k === "terverifikasi";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-b-xl border-t px-4 py-2",
        ok ? "border-emerald-100 bg-emerald-50/60" : "border-amber-100 bg-amber-50/70",
      )}
    >
      {ok ? <ShieldCheck aria-hidden="true" className="size-3.5 text-emerald-700" /> : <ShieldAlert aria-hidden="true" className="size-3.5 text-amber-700" />}
      <p className={cn("min-w-0 flex-1 text-[11px]", ok ? "text-emerald-900" : "text-amber-900")}>{teks[k]}</p>
      {canVerify && !ok && (
        <Button size="xs" disabled={sibuk} onClick={onVerifikasi}>
          <ShieldCheck /> {k === "belum" ? "Verifikasi" : "Verifikasi ulang"}
        </Button>
      )}
    </div>
  );
}
