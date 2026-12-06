"use client";

// Rincian satu bulan layanan (atau gabungan semua bulan jendela) di kartu Periode layanan:
// • Kiri: nama bulan + status batas ajuan (badge bernada + teks) + ubin Batas ajuan / Kedaluwarsa mulai.
// • Kanan: persen terkirim (angka besar) + bilah komposisi bertumpuk (urutan alur terbalik: terkirim →
//   siap kirim → INA-CBG → iDRG → belum diklaim) dengan celah 2 px antarsegmen, legenda berlabel + angka
//   (warna tidak pernah sendirian), lalu chip RI/RJ · belum pulang · dikembalikan BPJS.
// • Bilah = dekoratif (aria-hidden); angkanya dibacakan dari legenda. Lebar segmen = flex-grow sebanding
//   jumlah (transisi dimatikan saat prefers-reduced-motion).
// • Container query: sempit → bertumpuk; lebar → 2 kolom.

import type { ReactNode } from "react";
import { selisihHariKalender } from "@/lib/eklaim/periode";
import type { PeriodeBulanDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka, labelBulan, labelSisa, nadaTenggat } from "../shared/klaimLabel";
import { BadgeNada } from "../shared/klaimUi";
import { SEGMEN, TEKS_NADA, komposisi, statusPeriode, tanggalPanjang, type KomposisiBulan } from "./periodeTampil";

function Ubin({ label, nilai, ket, nadaKet }: { label: string; nilai: ReactNode; ket?: ReactNode; nadaKet?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-white px-2.5 py-2 ring-1 ring-slate-200/70">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold text-foreground tabular-nums">{nilai}</dd>
      {ket && <dd className={cn("text-[11px] tabular-nums", nadaKet ?? "text-muted-foreground")}>{ket}</dd>}
    </div>
  );
}

function BilahKomposisi({ k }: { k: KomposisiBulan }) {
  return (
    <div aria-hidden="true" className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
      {k.total === 0 ? (
        <span className="flex-1 bg-slate-200" />
      ) : (
        <>
          {SEGMEN.map((s) =>
            k.seg[s.kunci] > 0 ? (
              <span
                key={s.kunci}
                style={{ flexGrow: k.seg[s.kunci] }}
                className={cn("min-w-1 basis-0 rounded-xs transition-[flex-grow] duration-300 motion-reduce:transition-none", s.isi)}
              />
            ) : null,
          )}
          {k.belum > 0 && (
            <span
              style={{ flexGrow: k.belum }}
              className="min-w-1 basis-0 rounded-xs bg-slate-200 transition-[flex-grow] duration-300 motion-reduce:transition-none"
            />
          )}
        </>
      )}
    </div>
  );
}

function Legenda({ k }: { k: KomposisiBulan }) {
  const item = (kunci: string, label: string, isi: string, n: number) => (
    <li key={kunci} className={cn("flex items-center gap-1.5", n === 0 && "text-muted-foreground")}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-xs", isi)} />
      {label}
      <span className="font-semibold text-foreground tabular-nums">{angka(n)}</span>
    </li>
  );
  return (
    <ul aria-label="Komposisi alur klaim" className="flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] text-slate-700">
      {SEGMEN.map((s) => item(s.kunci, s.label, s.isi, k.seg[s.kunci]))}
      {item("belum", "Belum diklaim", "bg-slate-200 ring-1 ring-slate-300 ring-inset", k.belum)}
    </ul>
  );
}

export interface RingkasSemua {
  rentang: string;
  belumTuntas: number;
  lewatBatas: number;
}

export default function RincianPeriode({
  b,
  hariIni,
  bulanAjuan,
  semua,
  catatan,
}: {
  b: PeriodeBulanDTO;
  hariIni: string;
  bulanAjuan: string;
  /** Diisi = rincian gabungan semua bulan jendela (b = jumlahnya). */
  semua?: RingkasSemua;
  catatan?: ReactNode;
}) {
  const k = komposisi(b);
  const st = semua ? null : statusPeriode(b, k, hariIni);
  const sisaKedaluwarsa = selisihHariKalender(hariIni, b.kedaluwarsaMulai);

  return (
    <div className="@container flex flex-col gap-3">
      <div className="grid gap-x-6 gap-y-4 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @3xl:items-start">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-base leading-tight font-semibold tracking-tight">{semua ? "Semua bulan" : labelBulan(b.bulan)}</h3>
            {st && (
              <BadgeNada tone={st.nada} titik>
                {st.label}
              </BadgeNada>
            )}
            {!semua && b.bulan === bulanAjuan && <BadgeNada tone="teal">Periode ajuan</BadgeNada>}
            {semua && <BadgeNada tone="slate">{semua.rentang}</BadgeNada>}
          </div>
          <p className="text-xs text-muted-foreground">
            {st
              ? st.ket
              : "Ringkasan 7 bulan terakhir. Daftar di bawah memuat data terbaru lintas bulan — pilih satu bulan untuk daftar lengkap per periode."}
          </p>
          <dl className="grid grid-cols-2 gap-2">
            {semua ? (
              <>
                <Ubin
                  label="Bulan belum tuntas"
                  nilai={angka(semua.belumTuntas)}
                  ket={semua.belumTuntas > 0 ? "masih ada yang belum terkirim" : "semua bulan tuntas"}
                />
                <Ubin
                  label="Lewat batas ajuan"
                  nilai={`${angka(semua.lewatBatas)} kunjungan`}
                  ket={semua.lewatBatas > 0 ? "segera ajukan" : "tidak ada"}
                  nadaKet={semua.lewatBatas > 0 ? TEKS_NADA.rose : undefined}
                />
              </>
            ) : (
              <>
                <Ubin
                  label="Batas ajuan"
                  nilai={tanggalPanjang(b.batasAjuan)}
                  ket={st?.keadaan === "tuntas" ? "semua sudah terkirim" : labelSisa(st?.sisaHari ?? 0)}
                  nadaKet={st?.keadaan === "tuntas" ? TEKS_NADA.emerald : TEKS_NADA[nadaTenggat(st?.sisaHari ?? 0)]}
                />
                <Ubin
                  label="Kedaluwarsa mulai"
                  nilai={tanggalPanjang(b.kedaluwarsaMulai)}
                  ket={sisaKedaluwarsa <= 0 ? "sudah lewat" : `${angka(sisaKedaluwarsa)} hari lagi`}
                  nadaKet={sisaKedaluwarsa <= 0 && k.sisa > 0 ? TEKS_NADA.rose : undefined}
                />
              </>
            )}
          </dl>
        </div>

        <div className="flex min-w-0 flex-col gap-2.5">
          {k.total === 0 ? (
            <>
              <p className="text-xs text-muted-foreground">
                Belum ada kunjungan JKN ber-SEP dengan tanggal pulang di {semua ? "7 bulan terakhir" : "bulan ini"}.
              </p>
              <BilahKomposisi k={k} />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-2xl leading-none font-semibold text-emerald-800 tabular-nums">
                  {k.persen}
                  <span className="text-base">%</span>
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  terkirim · {angka(k.seg.terkirim)} dari {angka(k.total)} kunjungan JKN
                </span>
                {k.sisa > 0 && (
                  <span className="ml-auto text-xs font-medium text-slate-700 tabular-nums">{angka(k.sisa)} belum terkirim</span>
                )}
              </div>
              <BilahKomposisi k={k} />
              <Legenda k={k} />
              <div className="flex flex-wrap items-center gap-1.5">
                <BadgeNada tone="cyan">Rawat inap {angka(k.ri)}</BadgeNada>
                <BadgeNada tone="sky">Rawat jalan {angka(k.rj)}</BadgeNada>
                {k.belumPulang > 0 && <BadgeNada tone="slate">{angka(k.belumPulang)} belum pulang</BadgeNada>}
                {k.dikembalikan > 0 && (
                  <BadgeNada tone="rose" titik>
                    {angka(k.dikembalikan)} dikembalikan BPJS
                  </BadgeNada>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {catatan}
    </div>
  );
}
