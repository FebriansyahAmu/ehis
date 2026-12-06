"use client";

// Kartu "Final klaim" di atas tab Koding INA-CBG (C-A12) — langkah sesudah INA-CBG final:
// • INA-CBG final → gerbang kepatuhan (syarat kurang/peringatan + tautan perbaikan) dan tombol Final klaim.
//   Tombol tetap terlihat walau terkunci (aria-disabled + alasan dihubungkan lewat aria-describedby).
//   Server memeriksa ulang gerbang saat final (EKL-R14) — kartu ini hanya ringkasan.
// • Final → siap dikirim + siapa/kapan final (jejak audit claim_final) + Buka final klaim + tautan ke daftar
//   klaim (kirim ada di sana, kelompok Siap kirim).
// • Terkirim → final tidak bisa dibuka dari EHIS (E2039); status verifikasi BPJS dipantau di daftar klaim.
// Komponen shadcn: Card · Button + FinalKlaimDialog.

import { useId, useState } from "react";
import Link from "next/link";
import { CheckCircle2, LockOpen, Send, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import { angka, rp, waktu } from "../shared/klaimLabel";
import { BadgeNada, DaftarSyarat, KARTU } from "../shared/klaimUi";
import FinalKlaimDialog, { type AksiFinalKlaim } from "./FinalKlaimDialog";

const TAMPIL = ["InacbgFinal", "Final", "Terkirim"] as const;

/** Mengapa final klaim belum bisa dijalankan — urut dari yang paling perlu ditangani. */
function penghalangFinal(k: KlaimDetailDTO): string[] {
  const p: string[] = [];
  if (k.basi.ya) p.push("Data EHIS berubah sesudah data klaim dikirim — kirim ulang data klaim dulu.");
  for (const h of [k.idrg, k.inacbg]) {
    if (h && !h.valid) p.push(`Hasil ${h.sistem === "idrg" ? "iDRG" : "INA-CBG"} ${h.kode} tidak bisa di-grouping — buka kunci, perbaiki koding, grouping ulang.`);
  }
  const kurang = k.kesiapan.syarat.filter((s) => s.status === "kurang").length;
  if (kurang > 0) p.push(`${angka(kurang)} syarat kepatuhan belum terpenuhi.`);
  return p;
}

export default function FinalKlaimKartu({
  klaim,
  kunci,
  modeContoh,
  sibukLuar,
  onKlaim,
  umumkan,
}: {
  klaim: KlaimDetailDTO;
  /** Mengapa final/buka final tidak bisa dijalankan di sini (izin/fitur; null = boleh). */
  kunci: string | null;
  modeContoh: boolean;
  sibukLuar: boolean;
  onKlaim: (k: KlaimDetailDTO) => void;
  umumkan: (teks: string) => void;
}) {
  const id = useId();
  const [dialog, setDialog] = useState<AksiFinalKlaim | null>(null);
  if (!(TAMPIL as readonly string[]).includes(klaim.tahap)) return null;

  const tahap = klaim.tahap;
  const syaratTampil = klaim.kesiapan.syarat.filter((s) => s.status === "kurang" || s.status === "peringatan");
  const penghalang = penghalangFinal(klaim);
  const bisaFinal = kunci === null && penghalang.length === 0 && !sibukLuar;
  const jejakFinal = klaim.audit.find((a) => a.method === "claim_final" && a.hasil === "ok");
  const keDaftar = `/ehis-eklaim/klaim?tab=klaim&kelompok=${tahap === "Terkirim" ? "terkirim" : "final"}&bulan=${klaim.tenggat.bulanLayanan}&klaim=${encodeURIComponent(klaim.id)}`;

  const judul = tahap === "InacbgFinal" ? "Final klaim" : tahap === "Final" ? "Klaim final — siap dikirim" : "Klaim terkirim";

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 px-4 py-3.5">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span
            aria-hidden="true"
            className={
              tahap === "InacbgFinal"
                ? "flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700"
                : "flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"
            }
          >
            {tahap === "InacbgFinal" ? <ShieldCheck className="size-4" /> : tahap === "Final" ? <CheckCircle2 className="size-4" /> : <Send className="size-4" />}
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              {judul}
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {klaim.inacbg ? `INA-CBG ${klaim.inacbg.kode} · ${rp(klaim.inacbg.tarif)} dibayar` : "INA-CBG —"}
              {klaim.idrg ? ` · iDRG ${klaim.idrg.kode}` : ""}
            </p>
          </div>
          {tahap === "InacbgFinal" && (
            <BadgeNada tone={klaim.kesiapan.bisaFinal ? "emerald" : "amber"} titik className="w-fit">
              {klaim.kesiapan.bisaFinal ? "Syarat terpenuhi" : `${angka(klaim.kesiapan.syarat.filter((s) => s.status === "kurang").length)} syarat kurang`}
            </BadgeNada>
          )}
        </header>

        {tahap === "InacbgFinal" && (
          <>
            {syaratTampil.length > 0 ? (
              <DaftarSyarat syarat={syaratTampil} className="rounded-lg bg-slate-50/70 px-3 py-2.5" />
            ) : (
              <p className="text-xs text-foreground/80">
                Semua syarat kepatuhan terpenuhi. Verifikator memfinalkan klaim, lalu klaim dikirim ke pusat data Kemenkes &amp; BPJS.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
              {kunci !== null && <span className="mr-auto text-[11px] text-muted-foreground">{kunci}</span>}
              {kunci === null && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => bisaFinal && setDialog("final")}
                  aria-disabled={!bisaFinal || undefined}
                  aria-describedby={penghalang.length > 0 ? `${id}-penghalang` : undefined}
                  className="h-7 bg-teal-700 text-xs text-white hover:bg-teal-800 aria-disabled:cursor-not-allowed aria-disabled:bg-slate-200 aria-disabled:text-slate-500"
                >
                  <ShieldCheck aria-hidden="true" className="size-3.5" />
                  Final klaim
                </Button>
              )}
              {kunci === null && penghalang.length > 0 && (
                <ul id={`${id}-penghalang`} className="w-full text-right text-[11px] text-muted-foreground">
                  {penghalang.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        {tahap === "Final" && (
          <>
            <p className="text-xs text-foreground/80">
              Klaim terkunci di E-Klaim
              {jejakFinal ? (
                <span className="tabular-nums">
                  {" "}
                  oleh {jejakFinal.oleh} · {waktu(jejakFinal.at)}
                </span>
              ) : null}
              . Kirim ke pusat data dari daftar klaim (kelompok Siap kirim). Untuk mengubah koding, buka final klaim dulu.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
              {kunci !== null && <span className="mr-auto text-[11px] text-muted-foreground">{kunci}</span>}
              {kunci === null && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => !sibukLuar && setDialog("buka")}
                  aria-disabled={sibukLuar || undefined}
                  className="bg-white aria-disabled:opacity-70"
                >
                  <LockOpen aria-hidden="true" />
                  Buka final klaim
                </Button>
              )}
              <Button asChild size="xs" variant="outline" className="bg-white">
                <Link href={keDaftar}>
                  <Send aria-hidden="true" />
                  Kirim dari daftar klaim
                </Link>
              </Button>
            </div>
          </>
        )}

        {tahap === "Terkirim" && (
          <p className="text-xs text-foreground/80">
            Klaim sudah dikirim ke pusat data — final tidak bisa dibuka dari EHIS (E2039). Revisi mengikuti prosedur BPJS;{" "}
            <Link href={keDaftar} className="font-medium text-teal-800 underline-offset-2 hover:underline">
              pantau status verifikasi di daftar klaim
            </Link>
            .
          </p>
        )}
      </section>

      <FinalKlaimDialog
        aksi={dialog ?? "final"}
        klaim={dialog ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k) => {
          const aksi = dialog;
          setDialog(null);
          onKlaim(k);
          if (aksi === "final") {
            toast.success("Klaim final", `${k.inacbg?.kode ?? ""} · ${k.inacbg ? rp(k.inacbg.tarif) : ""} — siap dikirim ke pusat data`);
            umumkan("Klaim final, siap dikirim ke pusat data");
          } else {
            toast.info("Final klaim dibuka", "Klaim kembali ke INA-CBG final — re-edit INA-CBG atau iDRG bila koding perlu diubah");
            umumkan("Final klaim dibuka, klaim kembali ke INA-CBG final");
          }
        }}
      />
    </Card>
  );
}
