"use client";

// Sub-tab Ringkasan Discharge Planning: skor kesiapan, rencana pulang, 4 ubin (skrining 24 jam ·
// risiko LACE · edukasi esensial · butir wajib), alur P3 menurut STARKES, dan daftar tindak lanjut.

import { ArrowRight, BookOpenCheck, CalendarClock, ClipboardCheck, HeartPulse, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { TRANSPORTASI, TUJUAN_PULANG } from "@/lib/discharge/katalogDischarge";
import type { Asesmen } from "./dischargeShared";
import { LABEL_RISIKO, NADA_RISIKO, type AnalisisDP, type Tujuan } from "./analisisDP";
import { Lencana, Meter, NADA_TITIK, Ubin, fmtKunciHari, type Nada } from "./dpUi";

const labelDari = (opsi: readonly { value: string; label: string }[], v: string) => opsi.find((o) => o.value === v)?.label ?? "—";

function teksHariLagi(n: number | null): { teks: string; nada: Nada } {
  if (n === null) return { teks: "Belum ditetapkan", nada: "netral" };
  if (n < 0) return { teks: `Lewat ${Math.abs(n)} hari`, nada: "bahaya" };
  if (n === 0) return { teks: "Hari ini", nada: "waspada" };
  if (n === 1) return { teks: "Besok (H-1)", nada: "waspada" };
  return { teks: `${n} hari lagi`, nada: "info" };
}

export function RingkasanDP({
  asesmen, an, onBuka,
}: { asesmen: Asesmen; an: AnalisisDP; onBuka: (t: Tujuan) => void }) {
  const siap = an.wajibTotal > 0 && an.wajibOk === an.wajibTotal && an.asesmenLengkap;
  const nadaSkor: Nada = siap ? "aman" : an.skor >= 60 ? "info" : "waspada";
  const hl = teksHariLagi(an.hariLagi);

  const tenggat = {
    tepat: { nada: "aman" as Nada, teks: "Tepat waktu (≤ 24 jam)" },
    terlambat: { nada: "waspada" as Nada, teks: "Diisi > 24 jam sejak masuk" },
    berjalan: { nada: "info" as Nada, teks: `Sisa ${an.tenggat.sisaJam} jam dari batas 24 jam` },
    lewat: { nada: "bahaya" as Nada, teks: "Melewati batas 24 jam" },
    "tak-diketahui": { nada: "netral" as Nada, teks: "Waktu masuk tidak diketahui" },
  }[an.tenggat.status];

  const fase: { judul: string; acuan: string; nada: Nada; status: string; tujuan: Tujuan }[] = [
    {
      judul: "Skrining P3", acuan: "PP 1 (m) · ≤ 24 jam",
      nada: an.skrining.selesai ? (an.tenggat.status === "terlambat" ? "waspada" : "aman") : an.tenggat.status === "lewat" ? "bahaya" : "netral",
      status: an.skrining.selesai ? (an.skrining.perluLengkap ? `${an.skrining.positif} kriteria positif — P3 lengkap` : "Tidak ada kriteria — P3 sederhana") : `${an.skrining.terisi}/6 dinilai`,
      tujuan: { sub: "asesmen" },
    },
    {
      judul: "Asesmen kebutuhan", acuan: "AKP 5 · KE 3",
      nada: an.asesmenLengkap ? "aman" : an.skrining.selesai ? "waspada" : "netral",
      status: an.asesmenLengkap ? "Rencana, pendamping & kesiapan belajar lengkap" : `${an.kurang.length} isian belum lengkap`,
      tujuan: { sub: "asesmen" },
    },
    {
      judul: "Edukasi bertahap", acuan: "KE 4 · KE 5",
      nada: an.edukasi.siap ? "aman" : an.edukasi.tercakup ? "info" : "netral",
      status: `${an.edukasi.tercakup}/${an.edukasi.total} topik · esensial ${an.edukasi.esensialPaham}/${an.edukasi.esensialTotal} dipahami`,
      tujuan: { sub: "edukasi" },
    },
    {
      judul: "Kesiapan pulang", acuan: "AKP 5 EP c · PKPO 4",
      nada: an.wajibOk === an.wajibTotal ? "aman" : an.hariLagi !== null && an.hariLagi <= 1 ? "waspada" : "netral",
      status: `${an.wajibOk}/${an.wajibTotal} butir wajib terpenuhi`,
      tujuan: { sub: "kesiapan" },
    },
    {
      judul: "Pemulangan", acuan: "AKP 5.1 — tab Pasien Pulang",
      nada: "netral",
      status: "Disposisi, ringkasan pulang, obat & kontrol",
      tujuan: { tab: "pasien-pulang" },
    },
  ];

  return (
    <div className="grid gap-3">
      {/* Kesiapan + rencana */}
      <section aria-labelledby="dp-skor" className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="grid content-start gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 id="dp-skor" className="text-xs font-medium text-slate-500">Kesiapan pulang</h3>
            <Lencana nada={nadaSkor}>{siap ? "Siap dipulangkan" : "Dalam persiapan"}</Lencana>
          </div>
          <p className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{an.skor}<span className="text-base font-medium text-slate-400">%</span></p>
          <Meter nilai={an.skor} label="Skor kesiapan pulang" nada={siap ? "aman" : "aksen"} />
          <p className="text-[11px] text-slate-500">Asesmen 30 · edukasi esensial 30 · butir wajib kesiapan 40</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs @2xl:border-l @2xl:border-slate-100 @2xl:pl-4">
          <div>
            <dt className="text-slate-500">Perkiraan pulang</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{asesmen.tanggalRencanaKRS ? fmtKunciHari(asesmen.tanggalRencanaKRS) : "—"}</dd>
            <dd className="mt-1"><Lencana nada={hl.nada}>{hl.teks}</Lencana></dd>
          </div>
          <div>
            <dt className="text-slate-500">Lama rawat (perkiraan)</dt>
            <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">{an.lamaRawat} hari</dd>
          </div>
          <div>
            <dt className="text-slate-500">Tujuan pulang</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{labelDari(TUJUAN_PULANG, asesmen.tujuanPulang)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Pendamping</dt>
            <dd className="mt-0.5 truncate font-medium text-slate-900">
              {asesmen.caregiverNama || "—"}{asesmen.caregiverHubungan && <span className="font-normal text-slate-500"> · {asesmen.caregiverHubungan}</span>}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-slate-500">Transportasi</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{labelDari(TRANSPORTASI, asesmen.transportasi)}</dd>
          </div>
        </dl>
      </section>

      {/* Ubin */}
      <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        <Ubin ikon={CalendarClock} label="Skrining 24 jam" nada={tenggat.nada} nilai={an.skrining.selesai ? "Selesai" : `${an.skrining.terisi}/6 dinilai`} ket={tenggat.teks} onClick={() => onBuka({ sub: "asesmen" })} />
        <Ubin
          ikon={HeartPulse} label="Risiko rawat ulang"
          nada={an.lace.lengkap ? NADA_RISIKO[an.lace.risiko] : "netral"}
          nilai={an.lace.lengkap ? <>LACE {an.lace.total} · {LABEL_RISIKO[an.lace.risiko]}</> : "Belum dinilai"}
          ket={an.lace.lengkap ? `L${an.lace.L} A${an.lace.A} C${an.lace.C} E${an.lace.E}` : "Lengkapi jalur masuk & kunjungan IGD"}
          onClick={() => onBuka({ sub: "asesmen" })}
        />
        <Ubin ikon={BookOpenCheck} label="Edukasi esensial" nada={an.edukasi.siap ? "aman" : an.edukasi.perluUlang.length ? "waspada" : "netral"} nilai={`${an.edukasi.esensialPaham}/${an.edukasi.esensialTotal} dipahami`} ket={an.edukasi.perluUlang.length ? `${an.edukasi.perluUlang.length} topik perlu diulang` : `${an.edukasi.tercakup} topik sudah diberikan`} onClick={() => onBuka({ sub: "edukasi" })} />
        <Ubin ikon={ListChecks} label="Butir wajib kesiapan" nada={an.wajibOk === an.wajibTotal ? "aman" : "netral"} nilai={`${an.wajibOk}/${an.wajibTotal} terpenuhi`} ket="Otomatis dari rekam medis + konfirmasi" onClick={() => onBuka({ sub: "kesiapan" })} />
      </div>

      <div className="grid gap-3 @4xl:grid-cols-2">
        {/* Alur P3 */}
        <section aria-labelledby="dp-alur" className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <header className="border-b border-slate-100 px-4 py-2.5">
            <h3 id="dp-alur" className="text-sm font-semibold text-slate-800">Alur perencanaan pemulangan</h3>
            <p className="text-xs text-slate-500">Dimulai sejak pasien masuk, berakhir saat pemulangan (STARKES 2024)</p>
          </header>
          <ol className="px-4 py-2">
            {fase.map((f, i) => (
              <li key={f.judul} className="relative flex gap-3 pb-3 last:pb-0">
                {i < fase.length - 1 && <span aria-hidden="true" className="absolute top-5 bottom-0 left-[0.6875rem] w-px bg-slate-200" />}
                <span aria-hidden="true" className="relative z-10 mt-0.5 flex size-[1.375rem] shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-slate-200">
                  <span className={cn("size-2 rounded-full", NADA_TITIK[f.nada])} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <button
                      type="button"
                      onClick={() => onBuka(f.tujuan)}
                      className="rounded text-sm font-medium text-slate-800 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-teal-500/60"
                    >
                      {i + 1}. {f.judul}
                    </button>
                    <span className="text-[11px] text-slate-400">{f.acuan}</span>
                  </div>
                  <p className="text-xs text-slate-600">{f.status}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Tindak lanjut */}
        <section aria-labelledby="dp-tl" className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
            <div>
              <h3 id="dp-tl" className="text-sm font-semibold text-slate-800">Perlu ditindaklanjuti</h3>
              <p className="text-xs text-slate-500">Diurutkan dari yang paling mendesak</p>
            </div>
            {an.tindakLanjut.length > 0 && <Lencana nada="netral" titik={false}>{an.tindakLanjut.length}</Lencana>}
          </header>
          {an.tindakLanjut.length === 0 ? (
            <p className="flex items-center gap-2 px-4 py-6 text-xs text-slate-500">
              <ClipboardCheck className="size-4 text-emerald-600" aria-hidden="true" />
              Tidak ada yang tertunda. Lanjutkan pemantauan sampai hari pulang.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {an.tindakLanjut.map((t) => (
                <li key={t.id} className="flex items-start gap-2.5 px-4 py-2.5">
                  <span aria-hidden="true" className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", NADA_TITIK[t.nada])} />
                  <p className="min-w-0 flex-1 text-xs text-slate-700">{t.teks}</p>
                  <Button type="button" size="xs" variant="outline" className="shrink-0" onClick={() => onBuka(t.tujuan)}>
                    {t.label}<ArrowRight className="size-3" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
