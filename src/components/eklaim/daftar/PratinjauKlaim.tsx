"use client";

// Pratinjau klaim dari worklist (C-A04) — Sheet kanan, supaya koder melihat alur, hasil grouping, kesiapan,
// dan apa yang perlu dilakukan tanpa meninggalkan daftar. Isi memakai komponen detail klaim (AlurTahap,
// KartuHasil, PanelSamping varian polos) — satu sumber tampilan dengan halaman detail.
// • "Perlu tindakan" tampil paling atas dengan aksi perbaikannya (kirim ulang data, catat status).
// • Data dimuat ulang tiap kali daftar dimuat ulang (prop `versi`) — sesudah aksi, isi Sheet ikut segar;
//   saat memuat ulang, isi lama tetap tampil (tanpa kedip).
// • Kaki Sheet = aksi klaim (aturan sama dengan menu baris, lihat AksiKlaim) — aksi utama menonjol.
//   "Ruang kerja" membuka halaman koding & grouping; jadi tombol utama selama tahap iDRG (Draft/grouped).
// Komponen shadcn: Sheet · Button · Skeleton · Badge.

import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, FileCode2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { getKlaim } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import AlurTahap from "../klaimDetail/AlurTahap";
import KartuHasil from "../klaimDetail/KartuHasil";
import PanelSamping from "../klaimDetail/PanelSamping";
import { KELAS_GALAT_INFO, STATUS_BPJS_INFO, alasanTindakan, waktu, waktuRelatif } from "../shared/klaimLabel";
import { BadgeNada, GalatSederhana, JenisRawatBadge, StatusBpjsBadge, TahapBadge, pesanGalat } from "../shared/klaimUi";
import { AKSI_INFO, aksiUntuk, aksiUtama, type IzinAksi, type JenisAksi } from "./AksiKlaim";

interface Muat {
  kunci: string;
  klaim: KlaimDetailDTO | null;
  galat: string | null;
}

function Bagian({ judul, children, aksi }: { judul: string; children: ReactNode; aksi?: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 id={id} className="text-xs font-semibold">
          {judul}
        </h3>
        {aksi}
      </div>
      {children}
    </section>
  );
}

/** Kotak "perlu tindakan" — teks + ikon (bukan warna saja), aksi perbaikan di kanan bawah. */
function Tindakan({ nada, judul, children, aksi }: { nada: "amber" | "rose"; judul: string; children: ReactNode; aksi?: ReactNode }) {
  const Ikon = nada === "rose" ? XCircle : AlertTriangle;
  return (
    <div className={cn("flex gap-2.5 rounded-xl px-3 py-2.5 text-xs", nada === "rose" ? "bg-rose-50 text-rose-950" : "bg-amber-50 text-amber-950")}>
      <Ikon aria-hidden="true" className={cn("mt-0.5 size-3.5 shrink-0", nada === "rose" ? "text-rose-600" : "text-amber-600")} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-semibold">{judul}</p>
        <div className="text-[11px] leading-relaxed opacity-90">{children}</div>
        {aksi && <div className="mt-1 flex flex-wrap gap-1.5">{aksi}</div>}
      </div>
    </div>
  );
}

function Kerangka() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <Skeleton className="h-16 rounded-xl" />
      <Skeleton className="h-40 rounded-xl" />
      <Skeleton className="h-24 rounded-xl" />
      <Skeleton className="h-32 rounded-xl" />
    </div>
  );
}

export default function PratinjauKlaim({
  id,
  versi,
  sekarang,
  izin,
  sibuk,
  onTutup,
  onAksi,
}: {
  /** null = tertutup. */
  id: string | null;
  /** Putaran muat daftar — berubah → isi dimuat ulang. */
  versi: number;
  sekarang: number;
  izin: IzinAksi;
  /** Aksi langsung yang sedang berjalan untuk klaim ini (kirim ulang / tarik). */
  sibuk: JenisAksi | null;
  onTutup: () => void;
  onAksi: (aksi: JenisAksi, klaim: KlaimDetailDTO) => void;
}) {
  const [muat, setMuat] = useState<Muat | null>(null);
  const [ulangKe, setUlangKe] = useState(0);
  const kunci = id ? `${id}|${versi}|${ulangKe}` : null;

  useEffect(() => {
    if (!id) return;
    const ac = new AbortController();
    const k = `${id}|${versi}|${ulangKe}`;
    getKlaim(id, ac.signal).then(
      (klaim) => {
        if (!ac.signal.aborted) setMuat({ kunci: k, klaim, galat: null });
      },
      (e: unknown) => {
        if (!ac.signal.aborted) setMuat((p) => ({ kunci: k, klaim: p?.klaim?.id === id ? p.klaim : null, galat: pesanGalat(e) }));
      },
    );
    return () => ac.abort();
  }, [id, versi, ulangKe]);

  const klaim = muat?.klaim && muat.klaim.id === id ? muat.klaim : null;
  const memuat = kunci !== null && muat?.kunci !== kunci;
  const galat = !memuat && muat?.kunci === kunci ? muat.galat : null;

  const alasan = klaim ? alasanTindakan(klaim) : [];
  const aksi = klaim ? aksiUntuk(klaim, izin).filter((a) => a !== "hapus") : [];
  const utama = klaim ? aksiUtama(klaim, izin) : null;
  const riwayatTerakhir = klaim?.statusBpjsRiwayat.at(-1) ?? null;
  // Tahap iDRG tanpa aksi mendesak lain → ruang kerja jadi tombol utama.
  const kerjaUtama = klaim !== null && (klaim.tahap === "Draft" || klaim.tahap === "IdrgGrouped") && utama === null;

  const tombol = (a: JenisAksi, varian: "default" | "secondary" | "outline" = "outline") => {
    if (!klaim) return null;
    const { label, Ikon } = AKSI_INFO[a];
    const jalan = sibuk === a;
    return (
      <Button
        key={a}
        type="button"
        size="xs"
        variant={varian}
        onClick={() => !sibuk && onAksi(a, klaim)}
        aria-disabled={sibuk !== null}
        className={cn("aria-disabled:cursor-wait aria-disabled:opacity-70", varian === "outline" && "bg-white")}
      >
        {jalan ? <Spinner className="size-3" aria-hidden="true" /> : <Ikon aria-hidden="true" />}
        {label}
      </Button>
    );
  };

  return (
    <Sheet open={id !== null} onOpenChange={(buka) => !buka && onTutup()}>
      <SheetContent data-accent="teal" className="w-full gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="gap-1.5 border-b border-slate-100 px-5 pt-4 pb-3.5">
          <SheetTitle className="pr-8 text-sm">{klaim ? klaim.pasien.nama : "Ringkasan klaim"}</SheetTitle>
          <div className="flex items-center gap-0.5">
            <SheetDescription className="text-xs tabular-nums">
              {klaim ? `RM ${klaim.pasien.noRm} · SEP ${klaim.noSep}` : galat ? "Klaim gagal dimuat" : "Memuat klaim…"}
            </SheetDescription>
            {klaim && <CopyValueButton value={klaim.noSep} label={`No. SEP ${klaim.pasien.nama}`} />}
          </div>
          {klaim && (
            <div className="flex flex-wrap items-center gap-1.5">
              <JenisRawatBadge jenis={klaim.jenisRawat} />
              <TahapBadge tahap={klaim.tahap} />
              {klaim.tahap === "Terkirim" && <StatusBpjsBadge status={klaim.statusBpjs} />}
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Diperbarui <time dateTime={klaim.updatedAt}>{waktuRelatif(klaim.updatedAt, sekarang)}</time>
                {klaim.koder && ` · ${klaim.koder}`}
              </span>
            </div>
          )}
        </SheetHeader>

        <div aria-busy={memuat || undefined} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-4">
          {galat && <GalatSederhana judul="Klaim gagal dimuat" pesan={galat} onUlang={() => setUlangKe((n) => n + 1)} />}
          {!klaim && !galat && <Kerangka />}

          {klaim && (
            <>
              {alasan.length > 0 && (
                <Bagian judul="Perlu tindakan">
                  <div className="flex flex-col gap-2">
                    {alasan.includes("galat") && klaim.galat && (
                      <Tindakan nada="rose" judul={KELAS_GALAT_INFO[klaim.galat.kelas].judul}>
                        <span className="tabular-nums">
                          {klaim.galat.kode} · {klaim.galat.pesan}
                        </span>
                        <br />
                        {KELAS_GALAT_INFO[klaim.galat.kelas].saran}
                      </Tindakan>
                    )}
                    {alasan.includes("ungroupable") && (
                      <Tindakan nada="rose" judul="Hasil grouping tidak valid">
                        {klaim.galat?.kelas === "grouping" && <span className="tabular-nums">{klaim.galat.pesan}. </span>}
                        {KELAS_GALAT_INFO.grouping.saran}
                      </Tindakan>
                    )}
                    {alasan.includes("basi") && (
                      <Tindakan
                        nada="amber"
                        judul="Data EHIS berubah sesudah data klaim dikirim"
                        aksi={aksi.includes("kirim_ulang") ? tombol("kirim_ulang") : undefined}
                      >
                        {klaim.basi.alasan ?? "Sumber data klaim berubah."} Klaim belum bisa final sampai data dikirim ulang.
                      </Tindakan>
                    )}
                    {(alasan.includes("pending") || alasan.includes("tidak_layak")) && (
                      <Tindakan
                        nada={alasan.includes("tidak_layak") ? "rose" : "amber"}
                        judul={`Status BPJS: ${STATUS_BPJS_INFO[klaim.statusBpjs ?? "BelumDiverifikasi"].label}`}
                        aksi={aksi.includes("status") ? tombol("status") : undefined}
                      >
                        {riwayatTerakhir?.keterangan ?? STATUS_BPJS_INFO[klaim.statusBpjs ?? "BelumDiverifikasi"].ket}
                      </Tindakan>
                    )}
                  </div>
                </Bagian>
              )}

              <Bagian judul="Alur klaim">
                <AlurTahap klaim={klaim} />
              </Bagian>

              <Bagian judul="Hasil grouping & tarif">
                <KartuHasil klaim={klaim} />
              </Bagian>

              {klaim.statusBpjsRiwayat.length > 0 && (
                <Bagian judul="Riwayat status BPJS">
                  <ol className="flex flex-col gap-2">
                    {[...klaim.statusBpjsRiwayat].reverse().map((r, i) => (
                      <li key={`${r.tanggal}-${i}`} className="flex flex-col gap-0.5 rounded-lg bg-slate-50 px-2.5 py-2">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <BadgeNada tone={STATUS_BPJS_INFO[r.status].tone}>{STATUS_BPJS_INFO[r.status].label}</BadgeNada>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            <time dateTime={r.tanggal}>{waktu(r.tanggal)}</time> ·{" "}
                            {r.sumber === "ws" ? "dari E-Klaim" : `dicatat manual${r.oleh ? ` oleh ${r.oleh}` : ""}`}
                          </span>
                        </span>
                        {r.keterangan && <span className="text-[11px] text-foreground/80">{r.keterangan}</span>}
                      </li>
                    ))}
                  </ol>
                </Bagian>
              )}

              <PanelSamping klaim={klaim} polos />
            </>
          )}
        </div>

        {klaim && (
          <SheetFooter className="flex-row flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3">
            {aksi.includes("tarik") && (
              <span className="mr-auto">{tombol("tarik", "outline")}</span>
            )}
            {aksi.filter((a) => a !== "tarik" && a !== utama).map((a) => tombol(a, "outline"))}
            <Button asChild size="xs" variant={kerjaUtama ? "default" : "outline"} className={cn(!kerjaUtama && "bg-white")}>
              <Link href={`/ehis-eklaim/klaim/${encodeURIComponent(klaim.id)}`}>
                <FileCode2 aria-hidden="true" />
                {kerjaUtama ? "Koding & grouping" : "Ruang kerja"}
                <span className="sr-only"> klaim {klaim.pasien.nama}</span>
              </Link>
            </Button>
            {utama && tombol(utama, "default")}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
