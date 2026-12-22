"use client";

// Riwayat reaksi kontras pasien (semua order & kunjungan) + catatan alergi rekam medis yang menyebut kontras
// tanpa rincian. Kosong tidak pernah ditulis sebagai "tidak ada alergi".

import { CircleHelp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { gejalaDari, LABEL_AWITAN, LABEL_GOLONGAN, LABEL_LUARAN, PENANGANAN, zatDari } from "@/lib/radiologi/kontras/katalogKontras";
import type { AlergiPasienDTO, ReaksiKontrasDTO } from "@/lib/schemas/rad/kontras";
import { cn } from "@/lib/ui/utils";
import { fmtWaktu } from "../radDetail";
import { LENCANA, LencanaReaksi } from "./kontrasUi";

export const namaZatReaksi = (r: Pick<ReaksiKontrasDTO, "zat" | "golongan">) =>
  zatDari(r.zat)?.nama ?? `${LABEL_GOLONGAN[r.golongan]}, zat tidak diketahui`;

export function RiwayatReaksi({ reaksi, perluRinci, tulis, onRinci, onHapus }: {
  reaksi: readonly ReaksiKontrasDTO[];
  perluRinci: readonly AlergiPasienDTO[];
  tulis: boolean;
  onRinci: (a: AlergiPasienDTO) => void;
  onHapus: (r: ReaksiKontrasDTO) => void;
}) {
  return (
    <div className="@container flex flex-col gap-2">
      {reaksi.length === 0 && perluRinci.length === 0 && (
        <p className="flex items-start gap-2 text-xs text-slate-600">
          <CircleHelp aria-hidden="true" className="mt-px size-3.5 shrink-0 text-slate-400" />Belum ada reaksi kontras yang tercatat di EHIS. Tetap tanyakan ke pasien.
        </p>
      )}
      <ul className="grid gap-2 @3xl:grid-cols-2">
        {perluRinci.map((a) => (
          <li key={a.allergen} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-amber-50/70 px-3 py-2.5 ring-1 ring-amber-300 ring-inset">
            <div className="min-w-0 flex-1 basis-40">
              <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900">{a.allergen}<Badge className={cn(LENCANA, "bg-white text-amber-900 ring-amber-300")}>Perlu diperjelas</Badge></p>
              <p className="text-[11px] text-slate-600 tabular-nums">Daftar alergi {a.asal}, {fmtWaktu(a.tanggal)}{a.reaksi.length > 0 && `. Reaksi: ${a.reaksi.join(", ")}`}</p>
            </div>
            {tulis && <Button type="button" variant="outline" size="xs" className={cn(SENTUH, "bg-white")} onClick={() => onRinci(a)}>Rinci</Button>}
          </li>
        ))}
        {reaksi.map((r) => (
          <li key={r.id} className={cn("flex items-start gap-3 rounded-lg px-3 py-2.5 ring-1 ring-inset", r.jenis === "Hipersensitivitas" && r.derajat === "Berat" ? "bg-rose-50/60 ring-rose-300" : "bg-white ring-slate-200")}>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900">
                {namaZatReaksi(r)}<LencanaReaksi jenis={r.jenis} derajat={r.derajat} />
                {r.bahayaKulit && <Badge className={cn(LENCANA, "bg-rose-600 text-white ring-rose-600")}>Jangan diberikan lagi</Badge>}
              </p>
              <p className="text-[11px] text-slate-700">{r.gejala.map((k) => gejalaDari(k)?.label ?? k).join("; ") || "Gejala tidak diketahui"}</p>
              <p className="text-[11px] text-slate-600 tabular-nums">
                {r.mulaiAt ? fmtWaktu(r.mulaiAt) : (r.waktuRiwayat ?? "Waktu tidak diketahui")}, {r.awitan === "tidakTahu" ? "awitan tidak diketahui" : `${LABEL_AWITAN[r.awitan].toLowerCase()} setelah kontras`}
              </p>
              {r.vital && <p className="text-[11px] text-slate-600 tabular-nums">{[r.vital.td && `TD ${r.vital.td}`, r.vital.nadi !== null && `nadi ${r.vital.nadi}`, r.vital.napas !== null && `napas ${r.vital.napas}`, r.vital.spo2 !== null && `SpO2 ${r.vital.spo2}%`].filter(Boolean).join(", ")}</p>}
              {r.penanganan.length > 0 && <p className="text-[11px] text-slate-600">Penanganan: {r.penanganan.map((k) => PENANGANAN[k] ?? k).join(", ")}</p>}
              <p className="text-[11px] text-slate-600">
                {LABEL_LUARAN[r.luaran]}{r.triptase && ". Triptase diperiksa"}{r.rujukAlergi && ". Dirujuk ke dokter alergi"}
              </p>
              {r.catatan && <p className="text-[11px] whitespace-pre-wrap text-slate-700">{r.catatan}</p>}
              <p className="text-[11px] text-muted-foreground tabular-nums">Dicatat {r.petugas}, {fmtWaktu(r.createdAt)}</p>
            </div>
            {tulis && r.bisaHapus && <Button type="button" variant="ghost" size="icon-xs" className={SENTUH} aria-label={`Hapus catatan reaksi ${namaZatReaksi(r)}`} onClick={() => onHapus(r)}><Trash2 aria-hidden="true" /></Button>}
          </li>
        ))}
      </ul>
    </div>
  );
}
