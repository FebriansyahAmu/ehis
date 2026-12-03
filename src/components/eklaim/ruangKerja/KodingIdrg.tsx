"use client";

// Kartu koding iDRG (C-A06): kiri = saran dari rekam medis episode, kanan = daftar kode iDRG terurut
// (diagnosa ICD-10-IM · prosedur ICD-9-CM-IM). Wadah lebar → dua kolom (container query), sempit → bertumpuk.
// • Draf dipegang orkestrator; kartu ini mengubahnya lewat `onDraft(next)` dan mengumumkan perubahan
//   (tambah/hapus/urut ulang) lewat SATU `role="status"` tersembunyi.
// • Bilah simpan lengket di bawah kartu: status "belum disimpan" + Batalkan · Simpan · Simpan & grouping
//   (Ctrl/⌘+S ditangani orkestrator). Tanpa perubahan → bilah hanya status.
// • Koding terkunci (iDRG final / tanpa izin) → daftar hanya-baca + alasan.
// Komponen shadcn: Card · Button · Collapsible · Spinner.

import { useEffect, useId, useState } from "react";
import { ChevronDown, Code2, Lock, Save, Undo2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import type { TemuanPraCek } from "@/lib/eklaim/praCekIdrg";
import type { KlaimDetailDTO, ReferensiKodeDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka } from "../shared/klaimLabel";
import { KARTU } from "../shared/klaimUi";
import CariKode from "./CariKode";
import DaftarKode from "./DaftarKode";
import { JENIS_LABEL, barisDariReferensi, kunciBaru, notasi, type BarisKode, type DraftKoding, type JenisKode } from "./kodingDraft";
import SaranKlinis, { type TambahKlinis } from "./SaranKlinis";

export type ProsesKoding = "simpan" | "simpan_grouping" | null;

interface PermintaanCari {
  jenis: JenisKode;
  q: string;
  sumber: string;
  ke: number;
}

export default function KodingIdrg({
  klaim,
  draft,
  dirty,
  bolehUbah,
  alasanKunci,
  temuan,
  proses,
  onDraft,
  onSimpan,
  onSimpanGrouping,
  onBatalkan,
}: {
  klaim: KlaimDetailDTO;
  draft: DraftKoding;
  dirty: boolean;
  bolehUbah: boolean;
  /** Mengapa koding hanya-baca (null bila bisa diubah). */
  alasanKunci: string | null;
  temuan: TemuanPraCek[];
  proses: ProsesKoding;
  onDraft: (next: DraftKoding) => void;
  onSimpan: () => void;
  onSimpanGrouping: () => void;
  onBatalkan: () => void;
}) {
  const id = useId();
  const [pesan, setPesan] = useState("");
  const [baru, setBaru] = useState<string | null>(null);
  const [cari, setCari] = useState<PermintaanCari | null>(null);

  // Sorotan baris baru hilang sendiri.
  useEffect(() => {
    if (!baru) return;
    const t = window.setTimeout(() => setBaru(null), 2500);
    return () => window.clearTimeout(t);
  }, [baru]);

  const temuanPerKode = new Map<string, string[]>();
  for (const t of temuan) for (const k of t.kodeTerkait) temuanPerKode.set(k, [...(temuanPerKode.get(k) ?? []), t.kode]);

  const umumkan = (teks: string) => setPesan((p) => (p === teks ? `${teks} ` : teks));

  const ubahDaftar = (jenis: JenisKode, next: BarisKode[], teks: string) => {
    onDraft({ ...draft, [jenis]: next });
    umumkan(teks);
  };

  const tambahBaris = (b: BarisKode) => {
    if (b.jenis === "dx" && draft.dx.some((x) => x.kode === b.kode)) {
      umumkan(`${b.kode} sudah ada di diagnosa`);
      return;
    }
    const next = [...draft[b.jenis], b];
    onDraft({ ...draft, [b.jenis]: next });
    setBaru(b.kunci);
    const utama = b.jenis === "dx" && next.length === 1;
    umumkan(`${b.kode} ditambahkan ke ${JENIS_LABEL[b.jenis].tunggal}${utama ? " sebagai diagnosa utama" : `, urutan ${next.length}`}`);
  };

  const dariReferensi = (r: ReferensiKodeDTO, sumber: string | null) => {
    if (cari) {
      // Pencarian dari saran RME dipasang ulang (key) → fokus tak kembali sendiri; arahkan ke pemicu baru.
      setCari(null);
      window.requestAnimationFrame(() => document.getElementById(`${id}-cari-${r.jenis}`)?.focus());
    }
    tambahBaris(barisDariReferensi(r, sumber));
  };

  const dariKlinis = (t: TambahKlinis): BarisKode => ({
    kunci: kunciBaru(),
    jenis: t.jenis,
    kode: t.padanan.kode,
    deskripsi: t.padanan.deskripsi,
    jumlah: t.jumlah,
    sumberKlinis: t.sumberKlinis,
    tidakBerlakuInacbg: !t.padanan.berlakuInacbg,
  });

  const tambahSemua = (daftar: TambahKlinis[]) => {
    const baris = daftar.map(dariKlinis);
    const dx = [...draft.dx, ...baris.filter((b) => b.jenis === "dx")];
    const px = [...draft.px, ...baris.filter((b) => b.jenis === "px")];
    onDraft({ dx, px });
    setBaru(baris[0]?.kunci ?? null);
    umumkan(`${angka(baris.length)} kode dari rekam medis ditambahkan`);
  };

  const sibuk = proses !== null;
  const nDx = draft.dx.length;
  const nPx = draft.px.length;

  const kolomKode = (jenis: JenisKode) => {
    const label = JENIS_LABEL[jenis];
    const idCari = `${id}-cari-${jenis}`;
    const minta = cari?.jenis === jenis ? cari : null;
    return (
      <section aria-labelledby={`${id}-${jenis}`} className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h4 id={`${id}-${jenis}`} className="text-xs font-semibold">
            {label.jamak} <span className="font-normal text-muted-foreground">· {label.sistem}</span>
          </h4>
          <span className="text-[11px] text-muted-foreground tabular-nums">{angka(draft[jenis].length)} kode</span>
        </div>
        {bolehUbah && (
          <CariKode
            key={minta ? `minta-${minta.ke}` : "biasa"}
            id={idCari}
            jenis={jenis}
            daftar={draft[jenis]}
            qAwal={minta?.q}
            bukaAwal={minta !== null}
            sumberKlinis={minta?.sumber ?? null}
            nonaktif={sibuk}
            onPilih={dariReferensi}
          />
        )}
        <DaftarKode
          idBase={`${id}-${jenis}`}
          idCari={idCari}
          jenis={jenis}
          baris={draft[jenis]}
          bolehUbah={bolehUbah && !sibuk}
          temuan={temuanPerKode}
          baru={baru}
          onUbah={(next, teks) => ubahDaftar(jenis, next, teks)}
        />
      </section>
    );
  };

  return (
    <Card className={cn(KARTU, "relative")}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pt-3.5 pb-3">
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
            <Code2 className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              Koding iDRG
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {angka(nDx)} diagnosa · {angka(nPx)} prosedur · urutan diagnosa pertama = diagnosa utama
            </p>
          </div>
          {temuan.length > 0 && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800 tabular-nums">
              {temuan.length} temuan pra-cek
            </span>
          )}
        </header>

        {alasanKunci && (
          <p className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
            <Lock aria-hidden="true" className="mt-px size-3.5 shrink-0 text-slate-500" />
            {alasanKunci}
          </p>
        )}

        <div className="@container border-t border-slate-100">
          <div className="grid @3xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 @3xl:border-r @3xl:border-b-0">
              <SaranKlinis
                klinis={klaim.klinis}
                draft={draft}
                bolehUbah={bolehUbah && !sibuk}
                onTambah={(t) => tambahBaris(dariKlinis(t))}
                onTambahSemua={tambahSemua}
                onCari={(jenis, kodeWho) => setCari((p) => ({ jenis, q: kodeWho, sumber: kodeWho, ke: (p?.ke ?? 0) + 1 }))}
              />
            </div>
            <div className="flex flex-col gap-5 px-4 py-3.5">
              {kolomKode("dx")}
              {kolomKode("px")}

              {(nDx > 0 || nPx > 0) && (
                <Collapsible className="rounded-lg bg-slate-50">
                  <CollapsibleTrigger className="group/not flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-teal-600">
                    <ChevronDown aria-hidden="true" className="size-3 transition-transform group-data-[state=open]/not:rotate-180" />
                    Notasi yang dikirim ke E-Klaim
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-2.5 pb-2">
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
                      <dt className="text-muted-foreground">diagnosa</dt>
                      <dd className="font-medium break-all tabular-nums">{notasi(draft.dx) || "—"}</dd>
                      <dt className="text-muted-foreground">procedure</dt>
                      <dd className="font-medium break-all tabular-nums">{notasi(draft.px) || "—"}</dd>
                    </dl>
                    <p className="mt-1.5 text-[10px] text-muted-foreground">
                      <span className="tabular-nums">#</span> pemisah kode · <span className="tabular-nums">+N</span> jumlah · kode
                      prosedur berulang = setting berbeda
                    </p>
                  </CollapsibleContent>
                </Collapsible>
              )}
            </div>
          </div>
        </div>

        <p role="status" className="sr-only">
          {pesan}
        </p>

        {bolehUbah && (
          <div
            className={cn(
              "sticky bottom-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-xl border-t px-4 py-2.5 backdrop-blur",
              dirty ? "border-amber-200 bg-amber-50/95" : "border-slate-100 bg-white/95",
            )}
          >
            <span className={cn("flex min-w-0 flex-1 basis-48 items-center gap-1.5 text-[11px]", dirty ? "text-amber-900" : "text-muted-foreground")}>
              <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", dirty ? "bg-amber-500" : "bg-emerald-500")} />
              {dirty ? (
                <>
                  Perubahan belum disimpan ke E-Klaim
                  <kbd className="ml-1 hidden rounded bg-white/80 px-1 text-[10px] text-amber-900 ring-1 ring-amber-200 sm:inline">Ctrl/⌘ S</kbd>
                </>
              ) : (
                "Koding tersimpan di E-Klaim"
              )}
            </span>
            {dirty && (
              <span className="flex flex-wrap items-center gap-1.5">
                <Button type="button" variant="ghost" size="xs" onClick={onBatalkan} aria-disabled={sibuk || undefined} className="text-amber-950 hover:bg-amber-100 aria-disabled:opacity-50">
                  <Undo2 aria-hidden="true" />
                  Batalkan
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => !sibuk && onSimpan()}
                  aria-disabled={sibuk || undefined}
                  className="h-7 bg-white text-xs aria-disabled:cursor-wait aria-disabled:opacity-70"
                >
                  {proses === "simpan" ? <Spinner className="size-3" aria-hidden="true" /> : <Save aria-hidden="true" className="size-3.5" />}
                  Simpan
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => !sibuk && nDx > 0 && onSimpanGrouping()}
                  aria-disabled={sibuk || nDx === 0 || undefined}
                  aria-describedby={nDx === 0 ? `${id}-perlu-dx` : undefined}
                  className="h-7 text-xs aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                >
                  {proses === "simpan_grouping" ? <Spinner className="size-3" aria-hidden="true" /> : <Zap aria-hidden="true" className="size-3.5" />}
                  {proses === "simpan_grouping" ? "Menyimpan & grouping…" : "Simpan & grouping"}
                </Button>
                {nDx === 0 && (
                  <span id={`${id}-perlu-dx`} className="w-full text-right text-[11px] text-amber-900">
                    Grouping butuh minimal satu diagnosa.
                  </span>
                )}
              </span>
            )}
          </div>
        )}
      </section>
    </Card>
  );
}
