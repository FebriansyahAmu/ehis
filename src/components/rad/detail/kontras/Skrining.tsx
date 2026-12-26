"use client";

// Skrining sebelum kontras: pertanyaan yang relevan untuk golongan & pasien ini, fungsi ginjal, rekomendasi
// yang ikut berubah saat diisi, lalu keputusan. Server menghitung ulang rekomendasi dan eGFR. Risiko tinggi
// memerlukan nama dokter radiologi. Skrining tersimpan tidak diubah: "Nilai ulang" membuat versi baru.

import { useId, useState, type FormEvent } from "react";
import { Ban, Check, CircleAlert, Info, RotateCcw, Save, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { TombolBatal } from "@/components/shared/draf/TombolBatal";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { simpanSkriningKontras } from "@/lib/api/rad/kontras";
import { kirimPasti } from "@/lib/draf/kirimPasti";
import { hitungEgfr } from "@/lib/ginjal/fungsiGinjal";
import {
  daftarTanya, KEPUTUSAN, LABEL_KEPUTUSAN, nilaiSkrining, saranPencegahan, syaratKeputusan, tingkatTertinggi,
  type IsianSkrining, type Keputusan, type KunciTanya, type Rekomendasi, type Tingkat,
} from "@/lib/radiologi/kontras/aturanKontras";
import {
  DETAIL_REGIMEN, GOLONGAN, LABEL_GOLONGAN, LABEL_PENCEGAHAN, PENCEGAHAN, REGIMEN,
  type Golongan, type Regimen,
} from "@/lib/radiologi/kontras/katalogKontras";
import type { KontrasDTO, SkriningKontrasBody, SkriningKontrasDTO } from "@/lib/schemas/rad/kontras";
import { usiaTahun } from "@/lib/pasien/usia";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import type { useRadRoster } from "../../useRadRoster";
import { PilihPetugas } from "../PilihPetugas";
import { DRAF_SKRINING, isianSkrining, pasangSkrining } from "../isianRad";
import { bacaAngka, fmtWaktu, type DetailRad } from "../radDetail";
import { fokus, Galat, GalatKirim, ISIAN, LABEL, LENCANA, PilihBanyak, PilihSatu, useKirim } from "./kontrasUi";

const NADA: Record<Tingkat, { kartu: string; ikon: string; Ikon: LucideIcon; label: string }> = {
  larang: { kartu: "bg-rose-50 ring-rose-300", ikon: "text-rose-600", Ikon: Ban, label: "Jangan diberikan" },
  dokter: { kartu: "bg-amber-50 ring-amber-300", ikon: "text-amber-600", Ikon: TriangleAlert, label: "Perlu keputusan dokter" },
  siap: { kartu: "bg-sky-50/70 ring-sky-200", ikon: "text-sky-600", Ikon: CircleAlert, label: "Boleh dengan perhatian" },
  info: { kartu: "bg-slate-50 ring-slate-200", ikon: "text-slate-400", Ikon: Info, label: "Informasi" },
};

const fmtTgl = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function FormSkrining({ detail, data, golonganRencana, roster, pegawaiId, atasNamaAkun, ditugaskan, onData, onTutup, onRinci }: {
  detail: DetailRad;
  data: KontrasDTO;
  golonganRencana: Golongan | null;
  roster: ReturnType<typeof useRadRoster>;
  pegawaiId: string | null;
  /** Superuser/global tanpa roster dokter: keputusan atas nama akun. */
  atasNamaAkun: boolean;
  ditugaskan: boolean;
  onData: (d: KontrasDTO) => void;
  onTutup?: () => void;
  onRinci: () => void;
}) {
  const uid = useId();
  const { order } = detail;
  const { isian: isi, berubah, lanjutan, atur, ubah, gantiDasar, mulaiDari, tandaiTersimpan } = useIsianDraf(
    DRAF_SKRINING, order.id, isianSkrining(data, golonganRencana), { pasang: pasangSkrining },
  );
  useSaatBerubah(data, () => gantiDasar(isianSkrining(data, golonganRencana)));
  const { golongan, jawab, pakaiLab, kreatinin: kr, kreatininTanggal: krTgl, keputusan, pencegahan, regimen, dokter, alasan } = isi;
  const [dicoba, setDicoba] = useState(false);
  const [hariIni] = useState(() => new Date());
  const { sibuk, galat, kirim } = useKirim(order.id, onData);

  const usia = usiaTahun(order.tanggalLahir, localYmd(hariIni));
  const tanya = golongan ? daftarTanya(golongan, { gender: order.gender, usia }) : [];
  // Reaksi yang sudah tercatat = jawaban "ya"; petugas tetap bisa mengubahnya.
  const nilaiJawab = (k: KunciTanya) => jawab[k] ?? (k === "riwayatReaksi" && data.reaksi.length ? "ya" : "");
  const vaskular = golongan === "Iodium" || golongan === "Gadolinium";
  const angkaKr = bacaAngka(kr);
  const nilaiKr = !vaskular ? null : pakaiLab ? (data.kreatinin?.nilai ?? null) : (angkaKr ?? null);
  const egfr = hitungEgfr(nilaiKr, usia, order.gender);

  const ambil = <T,>(k: KunciTanya) => (tanya.some((t) => t.k === k) ? nilaiJawab(k) || null : null) as T | null;
  const isian: IsianSkrining | null = golongan && nilaiJawab("riwayatReaksi") ? {
    golongan,
    riwayatReaksi: nilaiJawab("riwayatReaksi") as IsianSkrining["riwayatReaksi"],
    asma: ambil("asma"), penyekatBeta: ambil("penyekatBeta"), ginjal: ambil("ginjal"),
    metformin: ambil("metformin"), tiroid: ambil("tiroid"), hamil: ambil("hamil"),
    kreatinin: nilaiKr,
    kreatininTanggal: nilaiKr !== null && !pakaiLab ? krTgl || null : null,
    kreatininSumber: nilaiKr === null ? null : pakaiLab ? "lab" : "luar",
  } : null;
  const saran = isian ? nilaiSkrining(isian, {
    egfr, reaksi: data.reaksi,
    labelBelumRinci: data.alergi.filter((a) => a.kontras && (a.kontras.golongan === null || a.kontras.golongan === golongan)).map((a) => a.allergen),
  }) : [];
  const cegah = pencegahan ?? saranPencegahan(saran);
  const syarat = keputusan ? syaratKeputusan(tingkatTertinggi(saran), keputusan) : { dokter: false, alasan: false };
  const lanjut = keputusan === "lanjut";
  const dokterId = dokter ?? roster.doctors.find((d) => d.pegawaiId === pegawaiId)?.pegawaiId ?? "";

  const salah: { id: string; pesan: string }[] = [
    ...(golongan ? [] : [{ id: `${uid}-golongan`, pesan: "Pilih golongan kontras." }]),
    ...tanya.filter((t) => !nilaiJawab(t.k)).map((t) => ({ id: `${uid}-${t.k}`, pesan: "Pilih jawaban." })),
    ...(vaskular && !pakaiLab && kr.trim() && !angkaKr ? [{ id: `${uid}-kr`, pesan: "Isi dengan angka, mis. 1,1." }] : []),
    ...(keputusan ? [] : [{ id: `${uid}-keputusan`, pesan: "Pilih keputusan." }]),
    ...(lanjut && cegah.includes("premedikasi") && !regimen ? [{ id: `${uid}-regimen`, pesan: "Pilih jadwal premedikasi." }] : []),
    ...(syarat.dokter && !dokterId && !atasNamaAkun ? [{ id: `${uid}-dokter`, pesan: "Pilih dokter radiologi yang memutuskan." }] : []),
    ...(syarat.alasan && !alasan.trim() ? [{ id: `${uid}-alasan`, pesan: "Isi alasan." }] : []),
  ];
  const galatDi = (k: string) => (dicoba ? salah.find((s) => s.id === `${uid}-${k}`)?.pesan ?? null : null);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk || !ditugaskan) return;
    setDicoba(true);
    if (salah[0] || !isian || !keputusan) { if (salah[0]) fokus(salah[0].id); return; }
    const isiKirim: SkriningKontrasBody = {
      isian, keputusan,
      pencegahan: lanjut ? cegah : [],
      regimen: lanjut && cegah.includes("premedikasi") && regimen ? regimen : undefined,
      alasan: syarat.alasan || alasan.trim() ? alasan : undefined,
      dokterPegawaiId: syarat.dokter && dokterId ? dokterId : undefined,
    };
    const ok = await kirim(() => kirimPasti(
      DRAF_SKRINING.kunci(order.id), isiKirim, (x, id) => simpanSkriningKontras(order.id, x, id),
    ).then(catatTersimpan), "Skrining kontras tersimpan", LABEL_KEPUTUSAN[keputusan]);
    if (ok) onTutup?.();
  }

  function catatTersimpan(baru: KontrasDTO): KontrasDTO {
    tandaiTersimpan(isi);
    return baru;
  }

  function batal() {
    mulaiDari(isianSkrining(data, golonganRencana));
    onTutup?.();
  }

  return (
    <form onSubmit={simpan} noValidate className="@container flex flex-col gap-4">
      {lanjutan && (
        <LanjutanDraf
          pada={lanjutan.pada}
          dasarBerubah={lanjutan.dasarBerubah}
          namaData="Skrining tersimpan"
          judulBuang="Mulai dari awal?"
          isian={["Skrining kontras"]}
          onUlang={() => mulaiDari(isianSkrining(data, golonganRencana))}
        />
      )}
      <PilihSatu
        id={`${uid}-golongan`} legenda="Golongan kontras" nilai={golongan} onUbah={(v) => ubah({ golongan: v })} galat={galatDi("golongan")}
        opsi={GOLONGAN.map((g) => ({ v: g, label: LABEL_GOLONGAN[g] }))}
      />

      {golongan && (
        <div className="grid gap-x-6 gap-y-4 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col divide-y divide-slate-100">
            {tanya.map((t) => (
              <div key={t.k} className="@container py-2.5 first:pt-0">
                <PilihSatu sebaris id={`${uid}-${t.k}`} legenda={t.tanya} ket={t.ket} opsi={t.opsi} nilai={nilaiJawab(t.k)} galat={galatDi(t.k)} onUbah={(v) => atur((kini) => ({ ...kini, jawab: { ...kini.jawab, [t.k]: v } }))} />
              </div>
            ))}
            {vaskular && (
              <div className="flex flex-col gap-2 pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-800">Kreatinin serum <span className="font-normal text-muted-foreground">(bila ada)</span></p>
                  {egfr !== null && <Badge className={cn(LENCANA, "tabular-nums", egfr < 30 ? "bg-rose-50 text-rose-900 ring-rose-300" : egfr < 45 ? "bg-amber-50 text-amber-900 ring-amber-300" : "bg-emerald-50 text-emerald-900 ring-emerald-200")}>eGFR {egfr} mL/menit/1,73 m²</Badge>}
                </div>
                {pakaiLab && data.kreatinin ? (
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900 tabular-nums">{data.kreatinin.tulisan ?? `${data.kreatinin.nilai.toLocaleString("id-ID")} ${data.kreatinin.satuan}`}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">Lab, {fmtWaktu(data.kreatinin.at)}</span>
                    <Button type="button" variant="link" size="xs" className="h-auto px-0 text-[11px]" onClick={() => ubah({ pakaiLab: false })}>Pakai hasil luar</Button>
                  </p>
                ) : (
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="w-32">
                      <label htmlFor={`${uid}-kr`} className="mb-1 block text-[11px] text-slate-600">Nilai (mg/dL)</label>
                      <Input id={`${uid}-kr`} value={kr} onChange={(e) => ubah({ kreatinin: e.target.value })} inputMode="decimal" autoComplete="off" placeholder="mis. 1,1" className={ISIAN} aria-invalid={!!galatDi("kr") || undefined} aria-describedby={galatDi("kr") ? `${uid}-kr-g` : undefined} />
                      {galatDi("kr") && <Galat id={`${uid}-kr-g`}>{galatDi("kr")}</Galat>}
                    </div>
                    <div className="w-44">
                      <label htmlFor={`${uid}-krt`} className="mb-1 block text-[11px] text-slate-600">Tanggal periksa</label>
                      <DatePicker id={`${uid}-krt`} value={krTgl} onChange={(v) => ubah({ kreatininTanggal: v })} placeholder="Pilih tanggal" />
                    </div>
                    {data.kreatinin && <Button type="button" variant="link" size="xs" className="mt-5 px-0 text-[11px]" onClick={() => ubah({ pakaiLab: true })}>Pakai hasil Lab</Button>}
                  </div>
                )}
                {data.kreatininTakTerbaca && (
                  <p className="text-[11px] font-medium text-amber-800">Hasil Lab terakhir tertulis {data.kreatininTakTerbaca}, jadi eGFR belum bisa dihitung. Tanyakan angkanya ke Lab.</p>
                )}
                {usia !== null && usia < 18 && nilaiKr !== null && <p className="text-[11px] text-muted-foreground">eGFR hanya dihitung untuk usia 18 tahun ke atas.</p>}
              </div>
            )}
          </div>

          <div aria-live="polite" aria-atomic="false" className="min-w-0 @3xl:border-l @3xl:border-slate-100 @3xl:pl-6">
            <p className={LABEL}>Rekomendasi</p>
            {!isian ? <p className="text-[11px] text-muted-foreground">Muncul setelah riwayat reaksi dijawab.</p>
              : saran.length === 0 ? (
                <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900 ring-1 ring-emerald-200 ring-inset">
                  <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />Tidak ada faktor risiko dari jawaban sejauh ini.
                </p>
              ) : <DaftarRekomendasi daftar={saran} onRinci={onRinci} />}
          </div>
        </div>
      )}

      {golongan && (
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-3.5">
          <PilihSatu id={`${uid}-keputusan`} legenda="Keputusan" nilai={keputusan} onUbah={(v) => ubah({ keputusan: v })} galat={galatDi("keputusan")} opsi={KEPUTUSAN.map((k) => ({ v: k, label: LABEL_KEPUTUSAN[k] }))} />
          {lanjut && (
            <div>
              <p className={LABEL}>Tindakan pencegahan</p>
              <PilihBanyak
                label="Tindakan pencegahan" nilai={cegah} onUbah={(v) => ubah({ pencegahan: v })}
                opsi={PENCEGAHAN.filter((p) => p !== "jedaMetformin" || golongan === "Iodium").map((p) => ({ v: p, label: LABEL_PENCEGAHAN[p] }))}
              />
            </div>
          )}
          {lanjut && cegah.includes("premedikasi") && (
            <div className="flex flex-col gap-2">
              <PilihSatu id={`${uid}-regimen`} legenda="Jadwal premedikasi (dewasa)" nilai={regimen} onUbah={(v) => ubah({ regimen: v })} galat={galatDi("regimen")} opsi={REGIMEN.map((r) => ({ v: r, label: DETAIL_REGIMEN[r].nama }))} />
              {regimen && <JadwalRegimen regimen={regimen} />}
            </div>
          )}
          {(syarat.dokter || syarat.alasan) && (
            <div className="grid gap-3 @2xl:grid-cols-2">
              {syarat.dokter && (
                <div className="min-w-0">
                  <p id={`${uid}-ld`} className={LABEL}>Diputuskan oleh</p>
                  <PilihPetugas
                    id={`${uid}-dokter`} petugas={roster.doctors} memuat={roster.loading} nilai={dokterId ? [dokterId] : []} onUbah={(v) => ubah({ dokter: v[0] ?? "" })}
                    placeholder={atasNamaAkun ? "Atas nama akun ini" : "Pilih dokter radiologi"} labelledBy={`${uid}-ld`} salah={!!galatDi("dokter")} describedBy={galatDi("dokter") ? `${uid}-dokter-g` : undefined}
                  />
                  {galatDi("dokter") && <Galat id={`${uid}-dokter-g`}>{galatDi("dokter")}</Galat>}
                </div>
              )}
              {syarat.alasan && (
                <div className="min-w-0">
                  <label htmlFor={`${uid}-alasan`} className={LABEL}>Alasan</label>
                  <Textarea id={`${uid}-alasan`} rows={2} maxLength={500} value={alasan} onChange={(e) => ubah({ alasan: e.target.value })} aria-invalid={!!galatDi("alasan") || undefined} aria-describedby={galatDi("alasan") ? `${uid}-alasan-g` : undefined} className="min-h-14 bg-white text-xs md:text-xs" />
                  {galatDi("alasan") && <Galat id={`${uid}-alasan-g`}>{galatDi("alasan")}</Galat>}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <GalatKirim>{galat}</GalatKirim>
      <div className="flex justify-end gap-2">
        {onTutup && <TombolBatal berubah={berubah} isian="Skrining kontras" disabled={sibuk} onBatal={batal} />}
        <Button type="submit" size="xs" className={SENTUH} disabled={sibuk || !ditugaskan}>{sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}Simpan skrining</Button>
      </div>
    </form>
  );
}

function DaftarRekomendasi({ daftar, onRinci }: { daftar: readonly Rekomendasi[]; onRinci?: () => void }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {daftar.map((r) => {
        const { kartu, ikon, Ikon, label } = NADA[r.tingkat];
        return (
          <li key={r.k} className={cn("flex gap-2 rounded-lg px-3 py-2.5 ring-1 ring-inset", kartu)}>
            <Ikon aria-hidden="true" className={cn("mt-px size-3.5 shrink-0", ikon)} />
            <div className="min-w-0 text-[11px] leading-relaxed text-slate-700">
              <p className="text-xs font-semibold text-slate-900"><span className="sr-only">{label}: </span>{r.judul}</p>
              <p>{r.isi}</p>
              {onRinci && (r.k === "belum-rinci" || r.k === "label") && <Button type="button" variant="link" size="xs" className="h-auto px-0 text-[11px]" onClick={onRinci}>Catat riwayat reaksi</Button>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function JadwalRegimen({ regimen }: { regimen: Regimen }) {
  return (
    <dl className="grid w-fit grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-[11px] tabular-nums">
      {DETAIL_REGIMEN[regimen].jadwal.map(([kapan, obat]) => (
        <div key={kapan} className="contents"><dt className="font-medium text-slate-900">{kapan}</dt><dd className="text-slate-600">{obat}</dd></div>
      ))}
    </dl>
  );
}

const NADA_KEPUTUSAN: Record<Keputusan, string> = {
  lanjut: "bg-emerald-50 text-emerald-900 ring-emerald-200", tunda: "bg-amber-50 text-amber-900 ring-amber-300", tanpaKontras: "bg-slate-100 text-slate-700 ring-slate-200",
};

export function SkriningTersimpan({ detail, s, basi, onUlang }: { detail: DetailRad; s: SkriningKontrasDTO; basi: boolean; onUlang?: () => void }) {
  const { order } = detail;
  const tanya = daftarTanya(s.isian.golongan, { gender: order.gender, usia: usiaTahun(order.tanggalLahir, localYmd(s.createdAt)) });
  const { kreatinin, kreatininTanggal, kreatininSumber } = s.isian;
  return (
    <div className="@container flex flex-col gap-3">
      {basi && (
        <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 ring-1 ring-amber-300 ring-inset">
          <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-600" />Ada reaksi yang dicatat setelah skrining ini. Nilai ulang sebelum memberi kontras lagi.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={cn(LENCANA, NADA_KEPUTUSAN[s.keputusan])}>{LABEL_KEPUTUSAN[s.keputusan]}</Badge>
        <span className="text-xs font-medium text-slate-900">{LABEL_GOLONGAN[s.isian.golongan]}</span>
        {s.egfr !== null && <span className="text-[11px] text-slate-600 tabular-nums">eGFR {s.egfr}</span>}
        <span className="text-[11px] text-muted-foreground tabular-nums">{s.petugas}, {fmtWaktu(s.createdAt)}</span>
        {onUlang && <Button variant={basi ? "default" : "outline"} size="xs" className={cn(SENTUH, "ml-auto", !basi && "bg-white")} onClick={onUlang}><RotateCcw aria-hidden="true" />Nilai ulang</Button>}
      </div>
      {(s.dokter || s.alasan) && (
        <p className="text-[11px] text-slate-700">
          {s.dokter && <>Diputuskan oleh <span className="font-medium text-slate-900">{s.dokter.nama}</span>. </>}
          {s.alasan && <>Alasan: {s.alasan}</>}
        </p>
      )}
      <div className="grid gap-x-6 gap-y-3 @3xl:grid-cols-2">
        <dl className="flex flex-col gap-1.5 text-[11px]">
          {tanya.map((t) => (
            <div key={t.k} className="flex justify-between gap-3 border-b border-slate-100 pb-1.5">
              <dt className="text-slate-600">{t.tanya}</dt>
              <dd className={cn("shrink-0 font-medium", s.isian[t.k] === "tidak" ? "text-slate-600" : "text-slate-900")}>{t.opsi.find((o) => o.v === s.isian[t.k])?.label ?? "—"}</dd>
            </div>
          ))}
          {kreatinin !== null && (
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Kreatinin</dt>
              <dd className="font-medium text-slate-900 tabular-nums">{kreatinin.toLocaleString("id-ID")} mg/dL <span className="font-normal text-muted-foreground">({kreatininSumber === "lab" ? "Lab" : "hasil luar"}{kreatininTanggal && `, ${fmtTgl(kreatininTanggal)}`})</span></dd>
            </div>
          )}
        </dl>
        <div className="flex min-w-0 flex-col gap-3">
          {s.rekomendasi.length > 0 && <DaftarRekomendasi daftar={s.rekomendasi} />}
          {s.pencegahan.length > 0 && (
            <div>
              <p className="text-[11px] font-medium text-slate-800">Tindakan pencegahan</p>
              <ul className="mt-1 flex flex-col gap-1 text-[11px] text-slate-700">
                {s.pencegahan.map((p) => <li key={p} className="flex gap-1.5"><Check aria-hidden="true" className="mt-0.5 size-3 shrink-0 text-teal-700" />{LABEL_PENCEGAHAN[p]}{p === "premedikasi" && s.regimen && `: ${DETAIL_REGIMEN[s.regimen].nama}`}</li>)}
              </ul>
              {s.regimen && <div className="mt-1.5 pl-4.5"><JadwalRegimen regimen={s.regimen} /></div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
