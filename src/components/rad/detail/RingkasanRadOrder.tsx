"use client";

// Panel samping halaman detail: yang perlu tetap terlihat saat membaca citra — kelengkapan laporan (baris
// = tombol ke isiannya), klinis & kontak dokter, pemeriksaan (kontras, hal yang perlu diperhatikan),
// akuisisi, dan pemeriksaan sebelumnya. Lengket di layar lebar. Dokter pengirim, waktu layanan, dan
// No. ACSN sudah ada di kepala halaman.

import type { ReactNode } from "react";
import { Camera, Check, ChevronRight, Circle, Phone, Syringe, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { LABEL_KEPUTUSAN } from "@/lib/radiologi/kontras/aturanKontras";
import { LABEL_GOLONGAN, zatDari } from "@/lib/radiologi/kontras/katalogKontras";
import { cn } from "@/lib/ui/utils";
import { KodeModalitas } from "../landing/DeretModalitas";
import { bisaDitulis, fmtWaktu, labelKontras, type DetailRad, type RiwayatRad, type Syarat } from "./radDetail";

const MAKS_SEBELUM = 3;

export function RingkasanRadOrder({ detail, syarat, sebelumnya, onSyarat, onBukaAkuisisi, onBukaKontras, onBukaRiwayat }: {
  detail: DetailRad;
  /** Syarat terbit (null = laporan tidak sedang ditulis akun ini). */
  syarat: readonly Syarat[] | null;
  sebelumnya: RiwayatRad;
  onSyarat: (s: Syarat) => void;
  onBukaAkuisisi: () => void;
  onBukaKontras: () => void;
  onBukaRiwayat: (orderId?: string) => void;
}) {
  const { order, item, akuisisi } = detail;
  return (
    <aside aria-label="Ringkasan order" className="flex flex-col gap-3 @4xl:sticky @4xl:top-4 @4xl:max-h-[calc(100dvh-16rem)] @4xl:self-start @4xl:overflow-y-auto @4xl:[scrollbar-width:thin]">
      {syarat && <Kelengkapan syarat={syarat} onPilih={onSyarat} />}

      <Kartu judul="Permintaan">
        {order.catatan && <p className="mt-2 rounded-lg bg-amber-50/70 px-2.5 py-2 text-xs whitespace-pre-wrap text-amber-950 ring-1 ring-amber-200 ring-inset">{order.catatan}</p>}
        <dl className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[11px]">
          {order.penulisKontak && <>
            <dt className="text-muted-foreground">Kontak dokter</dt>
            <dd><a href={`tel:${order.penulisKontak}`} className="inline-flex items-center gap-1 text-teal-800 underline-offset-2 hover:underline tabular-nums"><Phone aria-hidden="true" className="size-3" />{order.penulisKontak}</a></dd>
          </>}
          <dt className="text-muted-foreground">Order masuk</dt>
          <dd className="text-slate-800 tabular-nums"><time dateTime={order.createdAt}>{fmtWaktu(order.createdAt)}</time></dd>
        </dl>
      </Kartu>

      <Kartu judul="Pemeriksaan" hitung={item.items.length}>
        <ul className="mt-1.5 divide-y divide-slate-100">
          {item.items.map((i) => {
            const a = order.acuan.find((x) => x.itemId === i.id);
            return (
              <li key={i.id} className="flex flex-col gap-1.5 py-2 last:pb-0">
                <p className="flex items-start gap-2 text-xs font-medium text-slate-900">
                  <KodeModalitas kode={i.modalitas} />
                  <span className="min-w-0 pt-0.5">{i.nama}</span>
                </p>
                {a?.kontras && (
                  <Badge className="h-5 w-fit gap-1 rounded-md bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-900 ring-1 ring-amber-200 ring-inset">
                    <Syringe aria-hidden="true" />{labelKontras(a.kontras.jenis)}
                  </Badge>
                )}
                {!!a?.kontraindikasi.length && (
                  <p className="text-[11px] text-slate-600"><span className="font-medium text-slate-800">Perhatikan:</span> {a.kontraindikasi.join(", ")}</p>
                )}
                {i.persiapan && <p className="text-[11px] text-slate-600"><span className="font-medium text-slate-800">Persiapan:</span> {i.persiapan}</p>}
              </li>
            );
          })}
        </ul>
      </Kartu>

      <KartuKontras detail={detail} onBuka={onBukaKontras} />

      <Kartu judul="Akuisisi" lencana={<span className="text-[11px] font-normal text-muted-foreground">opsional</span>}>
        <div className="mt-1.5 flex items-center gap-2">
          <p className="min-w-0 flex-1 text-[11px] text-slate-600">
            {akuisisi
              ? <><span className="font-medium text-slate-800">{akuisisi.radiografer.map((r) => r.nama).join(", ") || "Tercatat"}</span><br /><time dateTime={akuisisi.selesaiAt ?? akuisisi.createdAt} className="tabular-nums">{fmtWaktu(akuisisi.selesaiAt ?? akuisisi.createdAt)}</time></>
              : "Belum dicatat"}
          </p>
          <Button variant="outline" size="xs" className={cn(SENTUH, "bg-white")} onClick={onBukaAkuisisi}>
            <Camera aria-hidden="true" />{!akuisisi && bisaDitulis(order.status) ? "Catat" : "Buka"}<span className="sr-only"> akuisisi</span>
          </Button>
        </div>
      </Kartu>

      <Sebelumnya daftar={sebelumnya} onBuka={onBukaRiwayat} />
    </aside>
  );
}

/** Tampil bila order berkontras, sudah diskrining/diberi kontras, atau pasien punya riwayat reaksi. */
function KartuKontras({ detail: { order, kontras }, onBuka }: { detail: DetailRad; onBuka: () => void }) {
  const rencana = order.acuan.some((a) => a.kontras);
  if (kontras !== "galat" && !rencana && !kontras.skrining && !kontras.pemberian.length && !kontras.reaksi.length) return null;
  const alergi = kontras === "galat" ? [] : kontras.reaksi.filter((r) => r.jenis === "Hipersensitivitas");
  const diberi = kontras === "galat" ? [] : kontras.pemberian;
  return (
    <Kartu judul="Kontras">
      <div className="mt-1.5 flex items-center gap-2">
        <div className="min-w-0 flex-1 text-[11px] text-slate-600">
          {alergi.length > 0 && (
            <p className="mb-1 flex items-start gap-1 font-semibold text-rose-800"><TriangleAlert aria-hidden="true" className="mt-px size-3 shrink-0" />Pernah alergi {[...new Set(alergi.map((r) => zatDari(r.zat)?.nama ?? LABEL_GOLONGAN[r.golongan].toLowerCase()))].join(", ")}</p>
          )}
          <p>
            {kontras === "galat" ? "Riwayat reaksi gagal dimuat."
              : diberi.length ? <>Diberikan {diberi.map((p) => `${zatDari(p.zat)?.nama ?? p.zat} ${p.dosisMl.toLocaleString("id-ID")} mL`).join(", ")}</>
                : kontras.skrining ? LABEL_KEPUTUSAN[kontras.skrining.keputusan]
                  : rencana ? "Belum diskrining" : "Tidak direncanakan"}
          </p>
        </div>
        <Button variant="outline" size="xs" className={cn(SENTUH, "bg-white")} onClick={onBuka}><Syringe aria-hidden="true" />Buka<span className="sr-only"> alergi kontras</span></Button>
      </div>
    </Kartu>
  );
}

function Kartu({ judul, hitung, lencana, children }: { judul: string; hitung?: number; lencana?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={judul} className="shrink-0 rounded-xl bg-white p-3.5 shadow-xs ring-1 ring-slate-200">
      <h3 className="flex items-center justify-between text-xs font-semibold text-slate-900">
        {judul}
        {hitung !== undefined && <span className="text-[11px] font-normal text-muted-foreground tabular-nums">{hitung}</span>}
        {lencana}
      </h3>
      {children}
    </section>
  );
}

function Kelengkapan({ syarat, onPilih }: { syarat: readonly Syarat[]; onPilih: (s: Syarat) => void }) {
  const ok = syarat.filter((s) => s.ok).length;
  const lengkap = ok === syarat.length;
  return (
    <Kartu
      judul={lengkap ? "Siap dirilis" : "Sebelum dirilis"}
      lencana={<span className={cn("text-[11px] tabular-nums", lengkap ? "font-semibold text-emerald-700" : "font-normal text-muted-foreground")}>{ok}/{syarat.length}</span>}
    >
      <ul className="mt-1.5 -mb-1 flex flex-col">
        {syarat.map((s) => (
          <li key={s.k}>
            {s.ok ? (
              <span className="flex h-7 items-center gap-2 text-xs text-slate-500">
                <Check aria-hidden="true" className="size-3.5 text-emerald-600" />{s.label}<span className="sr-only"> sudah</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onPilih(s)}
                className="group -mx-1.5 flex h-7 w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 text-left text-xs font-medium text-slate-900 transition-colors outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Circle aria-hidden="true" className="size-3.5 text-slate-300" />
                <span className="flex-1">{s.label}<span className="sr-only"> belum, buka isiannya</span></span>
                <ChevronRight aria-hidden="true" className="size-3.5 text-slate-400" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </Kartu>
  );
}

function Sebelumnya({ daftar, onBuka }: { daftar: RiwayatRad; onBuka: (id?: string) => void }) {
  return (
    <Kartu judul="Pemeriksaan sebelumnya" hitung={daftar === "galat" ? undefined : daftar?.length}>
      {daftar === "galat" ? (
        <p className="mt-1.5 text-[11px] text-rose-700">Gagal dimuat. <Button variant="link" size="xs" className="h-auto px-0 text-[11px]" onClick={() => onBuka()}>Buka Riwayat</Button></p>
      ) : daftar === null ? <Skeleton className="mt-2 h-8" /> : daftar.length === 0 ? (
        <p className="mt-1.5 text-[11px] text-muted-foreground">Belum ada order radiologi lain untuk pasien ini.</p>
      ) : (
        <ul className="mt-1.5 -mb-1 flex flex-col">
          {daftar.slice(0, MAKS_SEBELUM).map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => onBuka(o.id)} className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-slate-900">{o.items.map((i) => i.nama).join(", ")}</span>
                  <span className="block text-[11px] text-muted-foreground tabular-nums">{fmtWaktu(o.createdAt)}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-3.5 text-slate-400" />
              </button>
            </li>
          ))}
          {daftar.length > MAKS_SEBELUM && (
            <li><Button variant="link" size="xs" className="h-7 px-0" onClick={() => onBuka()}>Lihat semua ({daftar.length})</Button></li>
          )}
        </ul>
      )}
    </Kartu>
  );
}
