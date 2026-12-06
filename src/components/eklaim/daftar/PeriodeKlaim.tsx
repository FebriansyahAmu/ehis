"use client";

// Kartu "Periode layanan" di atas Daftar Klaim (C-A24 + saringan `bulan` C-A01/C-A02):
// • Kepala: navigasi ‹ bulan › + pemilih bulan (Popover kisi 12 bulan) + sakelar "Semua bulan" + pintasan
//   kembali ke periode ajuan. Bulan = bulan TANGGAL PULANG (kalender RS); batas ajuan tgl 10 bulan berikutnya.
// • Lini 7 bulan terakhir (pintasan saringan) + sorotan bulan lewat batas yang masih menyisakan kunjungan
//   (tombol langsung ke bulan paling tertinggal).
// • Rincian bulan terpilih: status batas, persen terkirim, komposisi alur, RI/RJ, dikembalikan BPJS.
//   Bulan di luar jendela / ringkasan gagal dimuat → dihitung dari daftar bulan itu yang sudah dimuat.
// • Catatan jujur bila daftar lebih pendek dari ringkasan (batas baris server, atau "Semua bulan").
// Komponen shadcn: Card · Button · Popover (PilihBulan) · Badge · Skeleton.

import { useId, useMemo, type ReactNode } from "react";
import { CalendarDays, CalendarRange, ChevronDown, ChevronLeft, ChevronRight, Info, Layers, RotateCw, TriangleAlert, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { bulanDari, bulanPengajuan, geserBulan, isBulan } from "@/lib/eklaim/periode";
import type { KandidatDTO, KlaimListItemDTO, PeriodeDTO } from "@/lib/schemas/eklaim/klaim";
import { angka, labelBulan } from "../shared/klaimLabel";
import { KARTU } from "../shared/klaimUi";
import LiniBulan from "./LiniBulan";
import PilihBulan, { type TandaBulan } from "./PilihBulan";
import RincianPeriode from "./RincianPeriode";
import { bulanDariDaftar, bulanPalingAwal, gabungBulan, komposisi, statusPeriode, type StatusPeriode } from "./periodeTampil";

const TERTINGGAL = new Set<StatusPeriode["keadaan"]>(["lewat", "kedaluwarsa"]);

function Catatan({ children, nada = "slate" }: { children: ReactNode; nada?: "slate" | "amber" }) {
  return (
    <p
      className={
        nada === "amber"
          ? "flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-950"
          : "flex items-start gap-1.5 text-[11px] text-muted-foreground"
      }
    >
      <Info aria-hidden="true" className="mt-px size-3 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export default function PeriodeKlaim({
  periode,
  galatPeriode,
  hariIni,
  nilai,
  kandidat,
  klaim,
  memuatDaftar,
  onPilih,
  onUlang,
}: {
  periode: PeriodeDTO | null;
  galatPeriode: string | null;
  /** Cadangan sebelum ringkasan termuat (kalender RS dari server). */
  hariIni: string;
  /** "YYYY-MM" atau "semua". */
  nilai: string;
  kandidat: readonly KandidatDTO[] | null;
  klaim: readonly KlaimListItemDTO[] | null;
  memuatDaftar: boolean;
  onPilih: (v: string) => void;
  onUlang: () => void;
}) {
  const id = useId();
  const hari = periode?.hariIni ?? hariIni;
  const ajuan = periode?.bulanPengajuan ?? bulanPengajuan(hari);
  const bulanIni = bulanDari(hari);
  const awal = bulanPalingAwal(hari);
  const semua = !isBulan(nilai);

  const status = useMemo(
    () => new Map((periode?.bulan ?? []).map((b) => [b.bulan, { b, st: statusPeriode(b, komposisi(b), hari) }])),
    [periode, hari],
  );
  const tanda = useMemo(() => {
    const m = new Map<string, TandaBulan>();
    for (const [ym, { st }] of status) if (st.nada !== "slate") m.set(ym, { nada: st.nada, label: st.label });
    return m;
  }, [status]);

  // Bulan lewat batas yang masih menyisakan kunjungan — paling lama dulu.
  const tertinggal = [...status.values()].filter((x) => TERTINGGAL.has(x.st.keadaan)).reverse();
  const sisaTertinggal = tertinggal.reduce((s, x) => s + komposisi(x.b).sisa, 0);
  const tujuanTertinggal = tertinggal.find((x) => x.b.bulan !== nilai)?.b.bulan ?? null;

  const daftarSiap = !memuatDaftar && kandidat !== null && klaim !== null;
  const dariRingkas = semua ? null : (status.get(nilai)?.b ?? null);
  const terpilih = semua
    ? periode
      ? gabungBulan(periode.bulan)
      : null
    : (dariRingkas ?? (daftarSiap ? bulanDariDaftar(nilai, kandidat, klaim) : null));

  const catatan: ReactNode[] = [];
  if (daftarSiap && terpilih && (semua || dariRingkas)) {
    const n = kandidat.length + klaim.length;
    const total = terpilih.kandidat.total + terpilih.klaim.total;
    if (kandidat.length < terpilih.kandidat.total || klaim.length < terpilih.klaim.total) {
      catatan.push(
        semua ? (
          <Catatan key="semua" nada="amber">
            Tampilan semua bulan hanya memuat data terbaru — {angka(n)} baris, sedangkan 7 bulan terakhir berisi {angka(total)}{" "}
            kunjungan. Pilih satu bulan untuk daftar lengkap.
          </Catatan>
        ) : (
          <Catatan key="batas" nada="amber">
            Daftar dibatasi {angka(n)} dari {angka(total)} kunjungan bulan ini.
          </Catatan>
        ),
      );
    }
  }
  if (!semua && !dariRingkas && periode && terpilih) {
    catatan.push(
      <Catatan key="luar">Di luar ringkasan 7 bulan terakhir — angka dihitung dari daftar bulan ini.</Catatan>,
    );
  }
  if (periode?.terpotong) {
    catatan.push(<Catatan key="potong">Ringkasan per bulan dihitung dari sebagian data karena jumlahnya sangat besar.</Catatan>);
  }

  const jendela = periode ? [...periode.bulan].reverse() : null;

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3.5 pb-3">
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <CalendarRange className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              Periode layanan
            </h2>
            <p className="text-xs text-muted-foreground">
              Bulan tanggal pulang pasien — berlaku untuk daftar Belum diklaim dan Klaim. Batas ajuan tanggal 10 bulan berikutnya.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <div role="group" aria-label="Pilih bulan layanan" className="flex items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={semua || nilai <= awal}
                onClick={() => onPilih(geserBulan(nilai, -1))}
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <PilihBulan nilai={nilai} hariIni={hari} bulanAjuan={ajuan} tanda={tanda} onPilih={onPilih}>
                <Button type="button" variant="secondary" size="xs" className="min-w-36 justify-between bg-white shadow-xs ring-1 ring-slate-200">
                  <CalendarDays aria-hidden="true" className="text-teal-700" />
                  <span className="flex-1 text-left tabular-nums">{semua ? "Semua bulan" : labelBulan(nilai)}</span>
                  <ChevronDown aria-hidden="true" className="opacity-60" />
                  <span className="sr-only">, ubah bulan layanan</span>
                </Button>
              </PilihBulan>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={semua || nilai >= bulanIni}
                onClick={() => onPilih(geserBulan(nilai, 1))}
                aria-label="Bulan berikutnya"
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
            {!semua && nilai !== ajuan && (
              <Button type="button" variant="ghost" size="xs" onClick={() => onPilih(ajuan)} className="text-teal-800">
                <Undo2 aria-hidden="true" />
                Periode ajuan
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={semua}
              onClick={() => onPilih(semua ? ajuan : "semua")}
              className="aria-pressed:bg-slate-100 aria-pressed:text-foreground"
            >
              <Layers aria-hidden="true" />
              Semua bulan
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-100 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="flex-1 text-[11px] text-muted-foreground">7 bulan terakhir · persen terkirim per bulan</p>
            {tujuanTertinggal && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onPilih(tujuanTertinggal)}
                className="text-rose-800 hover:bg-rose-50 hover:text-rose-900"
              >
                <TriangleAlert aria-hidden="true" />
                {angka(tertinggal.length)} bulan lewat batas · {angka(sisaTertinggal)} belum terkirim
              </Button>
            )}
          </div>
          {jendela ? (
            <LiniBulan bulan={jendela} nilai={nilai} hariIni={hari} bulanAjuan={ajuan} onPilih={onPilih} />
          ) : galatPeriode ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-muted-foreground">
              <span className="flex-1">Ringkasan per bulan gagal dimuat — {galatPeriode}</span>
              <Button type="button" variant="ghost" size="xs" onClick={onUlang}>
                <RotateCw aria-hidden="true" />
                Coba lagi
              </Button>
            </div>
          ) : (
            <div aria-hidden="true" className="flex gap-2 overflow-hidden">
              {Array.from({ length: 7 }, (_, i) => (
                <Skeleton key={i} className="h-[76px] w-32 flex-none rounded-xl" />
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3.5">
          {terpilih ? (
            <RincianPeriode
              b={terpilih}
              hariIni={hari}
              bulanAjuan={ajuan}
              semua={
                semua && jendela
                  ? {
                      rentang: `${labelBulan(jendela[0].bulan)} – ${labelBulan(jendela[jendela.length - 1].bulan)}`,
                      belumTuntas: [...status.values()].filter((x) => x.st.keadaan !== "tuntas" && x.st.keadaan !== "kosong").length,
                      lewatBatas: sisaTertinggal,
                    }
                  : undefined
              }
              catatan={catatan.length > 0 ? <div className="flex flex-col gap-1.5">{catatan}</div> : null}
            />
          ) : (
            <div aria-hidden="true" className="grid gap-3 sm:grid-cols-[2fr_3fr]">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
          )}
        </div>
      </section>
    </Card>
  );
}
