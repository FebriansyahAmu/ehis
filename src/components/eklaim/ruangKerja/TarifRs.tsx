"use client";

// Tab "Tarif RS" ruang kerja klaim — `tarif_rs` 18 kategori (C-D03) dari invoice episode, dibandingkan dengan
// tarif iDRG & INA-CBG (EKL-FR-D5). Hanya-baca: angka berasal dari Billing; perbaikan dilakukan di sana.
// • Baris ringkasan: tarif RS bruto · tarif iDRG · tarif INA-CBG (dasar pembayaran) + selisih. Selisih memakai
//   ikon + kata (Surplus/Defisit), bukan warna saja.
// • Komposisi = bilah tersegmen tinggi 5 kelompok (≤ 6 bagian) + legenda; porsi dicetak di blok yang muat,
//   sisanya lewat tooltip, nama aksesibel bilah, dan tabel.
// • Tabel 18 kategori per kelompok (wadah region + tabindex=0 untuk gulir papan ketik, container query),
//   bilah porsi per baris satu baseline; kategori bernilai nol disembunyikan di balik sakelar.
// • Validasi: Σ 18 kategori + baris belum terpetakan = bruto invoice; baris belum terpetakan & invoice Draft
//   memblokir pengiriman → kotak rose/amber + tautan ke rincian tagihan Billing.
// Komponen shadcn: Card · Button · Collapsible · Tooltip · Badge (BadgeNada).

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, CheckCircle2, ChevronDown, ExternalLink, Receipt, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { HasilGroupingRingkasDTO, KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { TARIF_RS_LABEL, angka, rp, rpRingkas } from "../shared/klaimLabel";
import { BadgeNada, KARTU } from "../shared/klaimUi";
import { hitungTarifRs, persen, selisihTarif, type KelompokHitung } from "./tarifRsData";

/** Porsi minimum supaya teks porsi muat di dalam blok (selebihnya lewat tooltip & tabel). */
const MUAT_LABEL = 0.12;

function Selisih({ tarif, tarifRs }: { tarif: number; tarifRs: number }) {
  const s = selisihTarif(tarif, tarifRs);
  const Ikon = s.surplus ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("flex items-center gap-1 text-[11px] font-medium", s.surplus ? "text-emerald-800" : "text-rose-800")}>
      <Ikon aria-hidden="true" className="size-3.5 shrink-0" />
      {s.surplus ? "Surplus" : "Defisit"} {rp(Math.abs(s.nilai))}
      <span className="font-normal text-muted-foreground">· {persen(s.porsi)} dari tarif RS</span>
    </span>
  );
}

function Ubin({
  label,
  hasil,
  tarifRs,
  catatan,
  utama = false,
}: {
  label: string;
  hasil: HasilGroupingRingkasDTO | null;
  tarifRs: number;
  catatan: string;
  utama?: boolean;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 rounded-xl px-3.5 py-3", utama ? "bg-sky-50/70 ring-1 ring-sky-100" : "bg-white ring-1 ring-slate-200/70")}>
      <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
        {label}
        {hasil && <span className="font-medium text-foreground tabular-nums">{hasil.kode}</span>}
        {hasil?.final && (
          <BadgeNada tone="emerald" titik>
            Final
          </BadgeNada>
        )}
      </span>
      {hasil?.valid ? (
        <>
          <span className="text-xl leading-tight font-semibold">{rp(hasil.tarif)}</span>
          <Selisih tarif={hasil.tarif} tarifRs={tarifRs} />
        </>
      ) : (
        <span className="text-sm text-muted-foreground">{hasil ? "Tidak bisa di-grouping" : "Belum di-grouping"}</span>
      )}
      <span className="mt-auto pt-1 text-[10px] text-muted-foreground">{catatan}</span>
    </div>
  );
}

function BilahKomposisi({ kelompok, sorot, onSorot }: { kelompok: KelompokHitung[]; sorot: string | null; onSorot: (k: string | null) => void }) {
  const ada = kelompok.filter((g) => g.nilai > 0);
  const namaAksesibel = `Komposisi tarif RS: ${ada.map((g) => `${g.label} ${rp(g.nilai)} (${persen(g.porsi)})`).join(", ")}`;
  if (ada.length === 0) return <p className="text-xs text-muted-foreground">Belum ada nilai tarif RS terpetakan.</p>;
  return (
    <TooltipProvider delayDuration={100}>
      <div role="img" aria-label={namaAksesibel} className="flex h-7 w-full gap-0.5 bg-white" onMouseLeave={() => onSorot(null)}>
        {ada.map((g) => (
          <Tooltip key={g.kunci}>
            <TooltipTrigger asChild>
              <span
                onMouseEnter={() => onSorot(g.kunci)}
                style={{ flexGrow: g.nilai, backgroundColor: g.warna }}
                className={cn(
                  "flex min-w-1 basis-0 items-center rounded px-1.5 text-[11px] font-semibold transition-opacity",
                  g.teksGelap ? "text-[#0b0b0b]" : "text-white",
                  sorot && sorot !== g.kunci && "opacity-40",
                )}
              >
                {g.porsi >= MUAT_LABEL && persen(g.porsi)}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">
              <span className="font-medium">{g.label}</span> · {rp(g.nilai)} · {persen(g.porsi)}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}

function Legenda({ kelompok, sorot, onSorot }: { kelompok: KelompokHitung[]; sorot: string | null; onSorot: (k: string | null) => void }) {
  return (
    <ul aria-label="Legenda kelompok tarif" className="flex flex-wrap gap-x-4 gap-y-1.5" onMouseLeave={() => onSorot(null)}>
      {kelompok
        .filter((g) => g.nilai > 0)
        .map((g) => (
          <li
            key={g.kunci}
            onMouseEnter={() => onSorot(g.kunci)}
            className={cn("flex items-center gap-1.5 text-[11px] transition-opacity", sorot && sorot !== g.kunci && "opacity-50")}
          >
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: g.warna }} />
            <span>{g.label}</span>
            <span className="text-muted-foreground tabular-nums">{rpRingkas(g.nilai)}</span>
          </li>
        ))}
    </ul>
  );
}

function TabelKategori({ kelompok, terpetakan, belumTerpetakan, bruto, sorot }: { kelompok: KelompokHitung[]; terpetakan: number; belumTerpetakan: number; bruto: number; sorot: string | null }) {
  const id = useId();
  const [tampilNol, setTampilNol] = useState(false);
  const semua = kelompok.flatMap((g) => g.baris);
  const nNol = semua.filter((b) => b.nilai === 0).length;
  const maks = Math.max(1, ...semua.map((b) => b.nilai));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${id}-judul`} className="text-xs font-semibold">
          Rincian 18 kategori
        </h3>
        {nNol > 0 && (
          <Button type="button" variant="ghost" size="xs" aria-pressed={tampilNol} onClick={() => setTampilNol((v) => !v)} className="text-muted-foreground">
            {tampilNol ? `Sembunyikan ${angka(nNol)} kategori bernilai nol` : `Tampilkan ${angka(nNol)} kategori bernilai nol`}
          </Button>
        )}
      </div>
      <div role="region" aria-labelledby={`${id}-judul`} tabIndex={0} className="@container overflow-x-auto rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
        <table className="w-full min-w-[30rem] border-collapse text-xs">
          <caption className="sr-only">Tarif RS per kategori E-Klaim, dikelompokkan; nilai dari invoice episode</caption>
          <thead>
            <tr className="text-[11px] text-muted-foreground">
              <th scope="col" className="py-1.5 pr-3 text-left font-medium">
                Kategori
              </th>
              <th scope="col" className="w-[38%] py-1.5 pr-3 text-left font-medium">
                Porsi dari Σ kategori
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                Nilai
              </th>
            </tr>
          </thead>
          {kelompok.map((g) => {
            const baris = tampilNol ? g.baris : g.baris.filter((b) => b.nilai > 0);
            if (baris.length === 0) return null;
            return (
              <tbody key={g.kunci} className={cn("transition-opacity", sorot && sorot !== g.kunci && "opacity-50")}>
                <tr className="border-t border-slate-200">
                  <th scope="rowgroup" colSpan={2} className="pt-2.5 pb-1 text-left text-[11px] font-semibold">
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: g.warna }} />
                      {g.label}
                      <span className="font-normal text-muted-foreground tabular-nums">· {persen(g.porsi)}</span>
                    </span>
                  </th>
                  <td className="pt-2.5 pb-1 text-right text-[11px] font-semibold tabular-nums">{rp(g.nilai)}</td>
                </tr>
                {baris.map((b) => (
                  <tr key={b.kunci} className={cn("align-top", b.nilai === 0 && "text-muted-foreground")}>
                    <th scope="row" className="py-1.5 pr-3 pl-4 text-left font-normal">
                      <span className="block">{TARIF_RS_LABEL[b.kunci]}</span>
                      {b.sumber.length > 0 && <span className="block text-[10px] text-muted-foreground">{b.sumber.join(" · ")}</span>}
                    </th>
                    <td className="py-1.5 pr-3">
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true" className="h-1.5 min-w-12 flex-1 rounded-full bg-slate-100">
                          {b.nilai > 0 && <span className="block h-full rounded-full" style={{ width: `${(b.nilai / maks) * 100}%`, backgroundColor: g.warna }} />}
                        </span>
                        <span className="w-9 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">{persen(terpetakan > 0 ? b.nilai / terpetakan : 0)}</span>
                      </span>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{rp(b.nilai)}</td>
                  </tr>
                ))}
              </tbody>
            );
          })}
          <tfoot className="border-t-2 border-slate-200 text-xs">
            <tr>
              <th scope="row" colSpan={2} className="pt-2 pr-3 text-left font-semibold">
                Σ 18 kategori <span className="font-normal text-muted-foreground">— dikirim sebagai tarif_rs</span>
              </th>
              <td className="pt-2 text-right font-semibold tabular-nums">{rp(terpetakan)}</td>
            </tr>
            {belumTerpetakan > 0 && (
              <>
                <tr className="text-rose-900">
                  <th scope="row" colSpan={2} className="pt-1 pr-3 text-left font-normal">
                    Belum terpetakan
                  </th>
                  <td className="pt-1 text-right tabular-nums">{rp(belumTerpetakan)}</td>
                </tr>
                <tr>
                  <th scope="row" colSpan={2} className="pt-1 pr-3 text-left font-normal text-muted-foreground">
                    Bruto invoice
                  </th>
                  <td className="pt-1 text-right tabular-nums">{rp(bruto)}</td>
                </tr>
              </>
            )}
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default function TarifRs({ klaim }: { klaim: KlaimDetailDTO }) {
  const id = useId();
  const [sorot, setSorot] = useState<string | null>(null);
  const r = hitungTarifRs(klaim);
  const muatan = Object.fromEntries(klaim.tarifRs.baris.map((b) => [b.kunci, String(b.nilai)]));
  const tautanBilling = `/ehis-billing/tagihan/kunjungan/${klaim.kunjunganId}`;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="@container">
        <div className="grid gap-2 @2xl:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-white px-3.5 py-3 ring-1 ring-slate-200/70">
            <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              Tarif RS · bruto invoice
              <BadgeNada tone={r.invoiceFinal ? "emerald" : "amber"} titik>
                {r.invoiceFinal ? "Invoice Final" : "Invoice Draft"}
              </BadgeNada>
            </span>
            <span className="text-xl leading-tight font-semibold">{rp(r.bruto)}</span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {angka(klaim.tarifRs.baris.filter((b) => b.nilai > 0).length)} dari 18 kategori terisi
            </span>
            <span className="mt-auto pt-1 text-[10px] text-muted-foreground">Dari Billing — sebelum diskon pasien</span>
          </div>
          <Ubin label="Tarif iDRG" hasil={klaim.idrg} tarifRs={r.bruto} catatan="Informasi uji coba — tidak dibayar" />
          <Ubin
            label="Tarif INA-CBG"
            hasil={klaim.inacbg}
            tarifRs={r.bruto}
            utama
            catatan={`Dasar pembayaran · ${klaim.jenisRawat === "RI" ? `kelas hak ${klaim.kelasHak}` : "rawat jalan"}`}
          />
        </div>
      </div>

      <Card className={KARTU}>
        <section aria-labelledby={id} className="flex flex-col gap-4 px-4 py-3.5">
          <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
              <Receipt className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 basis-56">
              <h2 id={id} className="text-sm font-semibold">
                Komposisi tarif RS
              </h2>
              <p className="text-[11px] text-muted-foreground">Invoice episode dipetakan ke 18 kategori tarif_rs E-Klaim</p>
            </div>
            <Button asChild size="xs" variant="outline" className="bg-white">
              <Link href={tautanBilling}>
                <ExternalLink aria-hidden="true" />
                Rincian tagihan
              </Link>
            </Button>
          </header>

          <div className="flex flex-col gap-2">
            <BilahKomposisi kelompok={r.kelompok} sorot={sorot} onSorot={setSorot} />
            <Legenda kelompok={r.kelompok} sorot={sorot} onSorot={setSorot} />
          </div>

          {r.seimbang && r.penghalang.length === 0 ? (
            <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-950">
              <CheckCircle2 aria-hidden="true" className="mt-px size-3.5 shrink-0 text-emerald-700" />
              Semua baris invoice terpetakan dan Σ 18 kategori sama dengan bruto invoice {rp(r.bruto)} — siap dikirim.
            </p>
          ) : (
            <div className="flex gap-2.5 rounded-xl bg-rose-50 px-3 py-2.5 text-rose-950">
              <XCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-rose-600" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-[11px]">
                <p className="text-xs font-semibold">Memblokir pengiriman klaim</p>
                <ul className="flex list-disc flex-col gap-0.5 pl-4">
                  {r.penghalang.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                  {!r.seimbang && <li>Σ kategori + belum terpetakan ({rp(r.terpetakan + r.belumTerpetakan)}) tidak sama dengan bruto invoice ({rp(r.bruto)}).</li>}
                </ul>
                {klaim.tarifRs.tidakTerpetakan.length > 0 && (
                  <ul aria-label="Baris invoice belum terpetakan" className="flex flex-col gap-1">
                    {klaim.tarifRs.tidakTerpetakan.map((t, i) => (
                      <li key={`${t.deskripsi}-${i}`} className="flex flex-wrap items-baseline gap-x-2 rounded-md bg-white/80 px-2.5 py-1.5 ring-1 ring-rose-100">
                        <span className="font-medium">{t.deskripsi}</span>
                        <span className="text-muted-foreground">kategori billing {t.kategoriBilling}</span>
                        <span className="ml-auto font-semibold tabular-nums">{rp(t.nilai)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-rose-900/80">Pemetaan kategori billing → 18 kategori diatur admin E-Klaim (peta tarif RS, belum ada halaman pengaturannya); invoice difinalkan di Billing.</p>
              </div>
            </div>
          )}

          <TabelKategori kelompok={r.kelompok} terpetakan={r.terpetakan} belumTerpetakan={r.belumTerpetakan} bruto={r.bruto} sorot={sorot} />

          <Collapsible className="border-t border-slate-100 pt-3">
            <CollapsibleTrigger className="group/mt flex items-center gap-1.5 rounded text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-teal-600">
              <ChevronDown aria-hidden="true" className="size-3 transition-transform group-data-[state=open]/mt:rotate-180" />
              Muatan tarif_rs yang dikirim ke E-Klaim
            </CollapsibleTrigger>
            <CollapsibleContent>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-slate-950 px-3 py-2.5 text-[11px] leading-relaxed text-slate-100 tabular-nums">
                {JSON.stringify({ tarif_rs: muatan }, null, 2)}
              </pre>
            </CollapsibleContent>
          </Collapsible>
        </section>
      </Card>
    </div>
  );
}
