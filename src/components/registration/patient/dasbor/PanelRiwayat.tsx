"use client";

// Panel Riwayat — perjalanan kunjungan pasien (terbaru dulu) sebagai daftar bertingkat dengan rel
// unit di kiri. Saring status (radio terlihat, berjumlah). Kunjungan terakhir/aktif terbuka;
// lainnya ringkas (shadcn Collapsible — aria-expanded otomatis). Tiap kunjungan: Rekam medis (tab
// baru, modul perawatan) + Detail (detail kunjungan registrasi). Isi: SPRI, penjamin + SEP (salin),
// DPJP, asal masuk, rujukan, diagnosa, order layanan.

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ClipboardList, FileCheck2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { PilihanRadio, SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { KunjunganRecord } from "@/lib/data";
import type { SpriDTO } from "@/lib/api/spri/spri";
import { cn } from "@/lib/ui/utils";
import { UNIT_CFG, kunjunganStatusView } from "../config";
import { isJkn, nadaKunjungan } from "./dasborShared";

type Saring = "semua" | KunjunganRecord["status"];
const LABEL_SARING: Record<Saring, string> = {
  semua: "Semua",
  Booking: "Booking",
  Aktif: "Sedang dilayani",
  Selesai: "Selesai",
  Dibatalkan: "Dibatalkan",
};
const URUT_SARING = Object.keys(LABEL_SARING) as Saring[];
const BATAS = 6;
const kunci = (k: KunjunganRecord) => k.id || k.noKunjungan;

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 text-xs">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-slate-900 wrap-break-word">{children}</dd>
    </div>
  );
}

function Kunjungan({
  k, terakhir, akhir, buka, onBuka, spri,
}: {
  k: KunjunganRecord;
  terakhir: boolean;
  /** Item terakhir yang tampil → tanpa garis penghubung ke bawah. */
  akhir: boolean;
  buka: boolean;
  onBuka: (v: boolean) => void;
  spri?: SpriDTO;
}) {
  const uc = UNIT_CFG[k.unit];
  const Ikon = uc.icon;
  const sv = kunjunganStatusView(k);
  const tone = nadaKunjungan(k);
  const dpjp = k.dokter && k.dokter !== "—" ? k.dokter : null;
  const lokasi = k.ruangan?.trim() || k.poli?.trim();
  const orders = k.orderedServices ?? [];
  const jkn = isJkn(k.penjamin);

  return (
    <li className="relative flex gap-3 pb-3 last:pb-0">
      {!akhir && <span aria-hidden="true" className="absolute top-8 bottom-0 left-3.5 w-px bg-slate-200" />}
      <span aria-hidden="true" className={cn("relative z-10 grid size-7 shrink-0 place-items-center rounded-lg ring-2 ring-white [&_svg]:size-3.5", uc.bg, uc.text)}>
        <Ikon />
      </span>
      <Collapsible
        open={buka}
        onOpenChange={onBuka}
        className={cn(
          "min-w-0 flex-1 rounded-lg ring-1 ring-inset",
          terakhir ? "bg-emerald-50/40 ring-emerald-200" : "bg-white ring-slate-200/80",
        )}
      >
        <div className="flex items-start gap-1.5 p-2.5">
          <CollapsibleTrigger className="group/kj flex min-w-0 flex-1 items-start gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="text-xs font-semibold text-slate-900">{k.unit}</span>
                {lokasi && <span className="text-xs text-slate-600">· {lokasi}</span>}
                <BadgeNada tone={tone} titik>{sv.label}</BadgeNada>
                {spri && <BadgeNada tone={spri.noReferensi ? "emerald" : "amber"}>SPRI</BadgeNada>}
                {terakhir && <span className="text-[11px] font-medium text-emerald-800">Terakhir</span>}
              </span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground tabular-nums">
                {k.tanggal} · {k.noKunjungan}
                {dpjp && <span className="hidden @md:inline"> · {dpjp}</span>}
              </span>
            </span>
            <ChevronDown aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-slate-400 transition-transform group-data-[state=open]/kj:rotate-180 motion-reduce:transition-none" />
            <span className="sr-only">{buka ? "Tutup rincian" : "Buka rincian"}</span>
          </CollapsibleTrigger>
          {k.klinisPath && (
            <Button asChild variant="ghost" size="xs" className={cn(SENTUH, "shrink-0 text-emerald-800 hover:bg-emerald-50")}>
              <Link href={k.klinisPath} target="_blank" rel="noopener noreferrer">
                <FileText aria-hidden="true" />
                <span className="hidden @md:inline">Rekam medis</span>
                <span className="sr-only @md:hidden">Rekam medis</span>
                <span className="sr-only"> {k.noKunjungan} (tab baru)</span>
              </Link>
            </Button>
          )}
        </div>

        <CollapsibleContent className="border-t border-slate-100 px-2.5 pt-2 pb-2.5">
          <div className="flex flex-col gap-2">
            {spri && (
              <div className={cn(
                "flex items-start gap-2 rounded-md px-2.5 py-1.5 text-xs ring-1 ring-inset",
                spri.noReferensi ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : "bg-amber-50 text-amber-900 ring-amber-200",
              )}>
                <FileCheck2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                <span className="min-w-0">
                  <span className="font-medium">SPRI diterbitkan{spri.status === "Dikonsumsi" ? " · teradmisi" : ""}</span>
                  <span className="block tabular-nums">
                    {spri.noReferensi ? `No. referensi ${spri.noReferensi}` : "Menunggu No. referensi BPJS"} · {spri.jenisPerawatan}
                  </span>
                </span>
              </div>
            )}
            <dl className="grid gap-1.5 @3xl:grid-cols-2 @3xl:gap-x-6">
              <Info label="Penjamin">
                <span className="tabular-nums">{k.penjamin ?? "—"}{jkn && k.noPenjamin ? ` · ${k.noPenjamin}` : ""}</span>
              </Info>
              {k.noSEP && (
                <Info label="No. SEP">
                  <span className="inline-flex items-center gap-0.5 tabular-nums">
                    {k.noSEP}
                    <CopyValueButton value={k.noSEP} label="No. SEP" />
                  </span>
                </Info>
              )}
              {dpjp && <Info label="DPJP">{dpjp}</Info>}
              {k.caraMasuk?.trim() && <Info label="Asal masuk">{k.caraMasuk}</Info>}
              {k.dokumen?.rujukan === "Ada" && <Info label="Rujukan">Ada surat rujukan</Info>}
              {k.diagnosa && k.diagnosa !== "—" && <Info label="Diagnosa">{k.diagnosa}</Info>}
            </dl>
            {orders.length > 0 && (
              <div>
                <p className="text-[11px] font-medium text-slate-600">Order layanan</p>
                <ul className="mt-1 flex flex-wrap gap-1">
                  {orders.map((o) => (
                    <li key={o.unit}>
                      <BadgeNada tone={o.selesai ? "emerald" : "amber"}>{o.unit} · {o.selesai ? "selesai" : "diproses"}</BadgeNada>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {k.detailPath && (
              <Button asChild variant="link" size="xs" className="h-6 w-fit px-0 text-emerald-800">
                <Link href={k.detailPath}>
                  Detail kunjungan
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

export function PanelRiwayat({
  idDasar, kunjungan, spriByKunjungan,
}: {
  idDasar: string;
  kunjungan: readonly KunjunganRecord[];
  spriByKunjungan: Record<string, SpriDTO>;
}) {
  const [saring, setSaring] = useState<Saring>("semua");
  const [semua, setSemua] = useState(false);
  const terakhirKey = useMemo(() => {
    const t = kunjungan.find((k) => k.status === "Aktif") ?? kunjungan.find((k) => k.status !== "Booking") ?? kunjungan[0];
    return t ? kunci(t) : "";
  }, [kunjungan]);

  // Default: hanya kunjungan terakhir/aktif terbuka. Reset saat DAFTAR berubah (render-time).
  const sig = kunjungan.map(kunci).join("|");
  const [sigLalu, setSigLalu] = useState<string | null>(null);
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set());
  if (sig !== sigLalu) {
    setSigLalu(sig);
    setTerbuka(new Set(terakhirKey ? [terakhirKey] : []));
    setSemua(false);
  }

  const jumlah = (s: Saring) => (s === "semua" ? kunjungan.length : kunjungan.filter((k) => k.status === s).length);
  const opsi = URUT_SARING
    .filter((s) => s === "semua" || jumlah(s) > 0)
    .map((s) => ({ value: s, label: `${LABEL_SARING[s]} (${jumlah(s)})` }));
  const tersaring = saring === "semua" ? kunjungan : kunjungan.filter((k) => k.status === saring);
  const tampil = semua ? tersaring : tersaring.slice(0, BATAS);

  if (kunjungan.length === 0) {
    return <KosongData ikon={ClipboardList} judul="Belum ada kunjungan" deskripsi="Kunjungan muncul di sini setelah pasien didaftarkan." />;
  }

  return (
    <div className="flex flex-col gap-3">
      <PilihanRadio id={`${idDasar}-saring`} label="Tampilkan" opsi={opsi} value={saring} onChange={(v) => { setSaring(v as Saring); setSemua(false); }} />
      {tampil.length === 0 ? (
        <p className="text-xs text-muted-foreground">Tidak ada kunjungan dengan status ini.</p>
      ) : (
        <ol className="flex flex-col">
          {tampil.map((k, i) => {
            const key = kunci(k);
            return (
              <Kunjungan
                key={key}
                k={k}
                terakhir={key === terakhirKey}
                akhir={i === tampil.length - 1}
                buka={terbuka.has(key)}
                onBuka={(v) => setTerbuka((s) => {
                  const n = new Set(s);
                  if (v) n.add(key);
                  else n.delete(key);
                  return n;
                })}
                spri={k.id ? spriByKunjungan[k.id] : undefined}
              />
            );
          })}
        </ol>
      )}
      {tersaring.length > BATAS && (
        <Button type="button" variant="ghost" size="xs" onClick={() => setSemua((v) => !v)} className={cn(SENTUH, "w-fit text-slate-700")}>
          <ChevronDown aria-hidden="true" className={cn("transition-transform motion-reduce:transition-none", semua && "rotate-180")} />
          {semua ? "Tampilkan lebih sedikit" : `Tampilkan ${tersaring.length - BATAS} kunjungan lainnya`}
        </Button>
      )}
    </div>
  );
}
