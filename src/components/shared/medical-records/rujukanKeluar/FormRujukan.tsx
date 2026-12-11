"use client";

// Isian surat rujukan keluar — 3 kartu: Tujuan rujukan · Waktu · Diagnosa & catatan.
// Pilihan = kartu radio (shadcn RadioGroup); faskes & poli = combobox referensi; tanggal = DatePicker
// global. Galat ditampilkan hanya sesudah field disentuh / percobaan terbit (ikon + teks), dan baru
// ditautkan ke `aria-describedby` saat tampil.

import { useCallback, type ReactNode } from "react";
import { AlertCircle, CalendarClock, Check, FileText, Info, Navigation } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/shared/inputs";
import { listSarana, listSpesialistik } from "@/lib/bpjs/vClaimRujukan";
import type { RujukanKonteksDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { cn } from "@/lib/ui/utils";
import { PilihReferensi } from "./PilihReferensi";
import {
  CATATAN_MAKS, JNS_PELAYANAN, MASA_BERLAKU_HARI, TIPE_RUJUKAN, fmtTgl, tambahHari,
  type FieldRujukan, type IsianRujukan, type KodeNama,
} from "./rujukanKeluarShared";

const SENTUH = "relative pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-2";

export interface FormRujukanProps {
  idDasar: string;
  konteks: RujukanKonteksDTO;
  isian: IsianRujukan;
  ubah: (patch: Partial<IsianRujukan>, field?: FieldRujukan) => void;
  /** Galat yang BOLEH tampil (sudah disentuh / sudah mencoba terbit). */
  galat: Partial<Record<FieldRujukan, string>>;
  terkunci?: boolean;
}

export const idField = (dasar: string, f: FieldRujukan) => `${dasar}-${f}`;
const idGalat = (dasar: string, f: FieldRujukan) => `${dasar}-${f}-galat`;

function Galat({ id, pesan }: { id: string; pesan?: string }) {
  if (!pesan) return null;
  return (
    <p id={id} className="flex items-start gap-1 text-[11px] text-rose-700">
      <AlertCircle role="img" aria-label="Galat" className="mt-px size-3 shrink-0" />
      {pesan}
    </p>
  );
}

function Bidang({ label, wajib, htmlFor, petunjuk, children, galat }: {
  label: string; wajib?: boolean; htmlFor?: string; petunjuk?: ReactNode; children: ReactNode; galat?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={htmlFor} className="text-[11px] font-medium text-slate-600">
        {label}
        {wajib && <span aria-hidden="true" className="text-rose-500">*</span>}
      </Label>
      {children}
      {petunjuk && <p className="text-[10.5px] leading-snug text-slate-500">{petunjuk}</p>}
      {galat}
    </div>
  );
}

/** Kartu radio: pilihan terpilih = latar sky lembut + cincin + centang. */
function KartuPilihan({ value, label, ket, dipilih, disabled }: { value: string; label: string; ket: string; dipilih: boolean; disabled?: boolean }) {
  return (
    <RadioGroupPrimitive.Item
      value={value}
      disabled={disabled}
      className={cn(
        "flex min-w-0 items-start gap-2 rounded-md bg-white px-2.5 py-2 text-left ring-1 ring-slate-200 transition-[background-color,box-shadow]",
        "hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-50",
        dipilih && "bg-sky-50 ring-2 ring-sky-600 hover:bg-sky-50",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-px grid size-3.5 shrink-0 place-items-center rounded-full border border-slate-300 bg-white",
          dipilih && "border-sky-600 bg-sky-600 text-white",
        )}
      >
        {dipilih && <Check className="size-2.5" strokeWidth={3} />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cn("text-[11.5px] font-semibold", dipilih ? "text-sky-950" : "text-slate-800")}>{label}</span>
        <span className="text-[10.5px] leading-snug text-slate-500">{ket}</span>
      </span>
    </RadioGroupPrimitive.Item>
  );
}

export function FormRujukan({ idDasar, konteks, isian, ubah, galat, terkunci }: FormRujukanProps) {
  const jkn = konteks.jenis === "jkn";
  const prb = isian.tipeRujukan === "2";
  const jenisFaskes: "FKTP" | "FKRTL" = prb ? "FKTP" : "FKRTL";
  const desc = (f: FieldRujukan, ...lain: (string | false | undefined)[]) =>
    [...lain, galat[f] && idGalat(idDasar, f)].filter(Boolean).join(" ") || undefined;

  const muatFaskes = useCallback(async (q: string): Promise<KodeNama[]> => {
    const res = await listSarana(q, jenisFaskes);
    if (!res.ok) throw new Error(res.error.message);
    return (res.value.response ?? []).map((f) => ({ kode: f.kdFaskes, nama: f.nmFaskes }));
  }, [jenisFaskes]);

  const muatPoli = useCallback(async (q: string): Promise<KodeNama[]> => {
    const res = await listSpesialistik();
    if (!res.ok) throw new Error(res.error.message);
    const l = q.toLowerCase();
    return (res.value.response ?? [])
      .map((p) => ({ kode: p.kdSpesialis, nama: p.nmSpesialis }))
      .filter((p) => !l || p.nama.toLowerCase().includes(l) || p.kode.toLowerCase().includes(l));
  }, []);

  const berlaku = isian.tglRujukan ? tambahHari(isian.tglRujukan, MASA_BERLAKU_HARI) : "";
  const pintas = [
    { label: "Besok", n: 1 },
    { label: "+3 hari", n: 3 },
    { label: "+7 hari", n: 7 },
  ];
  const sisaCatatan = CATATAN_MAKS - isian.catatan.length;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* ── Tujuan ── */}
      <Card className="gap-3 py-3">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Navigation aria-hidden className="size-3.5 text-sky-700" /> Tujuan rujukan
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-4">
          <fieldset className="flex flex-col gap-1.5" disabled={terkunci}>
            <legend className="mb-1.5 text-[11px] font-medium text-slate-600">Tipe rujukan</legend>
            <RadioGroup
              value={isian.tipeRujukan}
              onValueChange={(v) => {
                const tipe = v as IsianRujukan["tipeRujukan"];
                const keFktp = (tipe === "2") !== prb;
                ubah({
                  tipeRujukan: tipe,
                  ...(tipe === "2" ? { poli: null, jnsPelayanan: "2" as const } : {}),
                  ...(keFktp ? { tujuan: null } : {}),
                });
              }}
              className="grid grid-cols-1 gap-1.5 @lg:grid-cols-3"
            >
              {TIPE_RUJUKAN.map((t) => (
                <KartuPilihan key={t.v} value={t.v} label={t.label} ket={t.ket} dipilih={isian.tipeRujukan === t.v} />
              ))}
            </RadioGroup>
          </fieldset>

          <fieldset className="flex flex-col gap-1.5" disabled={terkunci}>
            <legend className="mb-1.5 text-[11px] font-medium text-slate-600">Jenis pelayanan di faskes tujuan</legend>
            <RadioGroup
              id={idField(idDasar, "jnsPelayanan")}
              value={isian.jnsPelayanan}
              onValueChange={(v) => ubah({ jnsPelayanan: v as IsianRujukan["jnsPelayanan"] }, "jnsPelayanan")}
              aria-describedby={desc("jnsPelayanan")}
              className="grid grid-cols-2 gap-1.5"
            >
              {JNS_PELAYANAN.map((p) => (
                <KartuPilihan key={p.v} value={p.v} label={p.label} ket={p.ket} dipilih={isian.jnsPelayanan === p.v} disabled={prb && p.v === "1"} />
              ))}
            </RadioGroup>
            <Galat id={idGalat(idDasar, "jnsPelayanan")} pesan={galat.jnsPelayanan} />
          </fieldset>

          <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2">
            <Bidang
              label={`Faskes tujuan (${jenisFaskes})`}
              wajib
              htmlFor={idField(idDasar, "tujuan")}
              petunjuk={jkn ? "Referensi faskes BPJS — kode PPK dikirim sebagai ppkDirujuk." : "Pilih dari referensi atau ketik nama faskes."}
              galat={<Galat id={idGalat(idDasar, "tujuan")} pesan={galat.tujuan} />}
            >
              <PilihReferensi
                id={idField(idDasar, "tujuan")}
                value={isian.tujuan}
                onChange={(v) => ubah({ tujuan: v }, "tujuan")}
                muat={muatFaskes}
                kunciMuat={jenisFaskes}
                bebas={!jkn}
                placeholder={prb ? "Cari FKTP asal peserta…" : "Cari rumah sakit tujuan…"}
                cariPlaceholder="Ketik nama faskes…"
                invalid={!!galat.tujuan}
                describedBy={desc("tujuan")}
                disabled={terkunci}
              />
            </Bidang>
            <Bidang
              label="Poli tujuan"
              wajib={jkn && !prb}
              htmlFor={idField(idDasar, "poli")}
              petunjuk={prb ? "Tidak dipakai untuk rujuk balik PRB (poliRujukan dikirim kosong)." : "Poli spesialistik di faskes tujuan."}
              galat={<Galat id={idGalat(idDasar, "poli")} pesan={galat.poli} />}
            >
              <PilihReferensi
                id={idField(idDasar, "poli")}
                value={prb ? null : isian.poli}
                onChange={(v) => ubah({ poli: v }, "poli")}
                muat={muatPoli}
                bebas={!jkn}
                placeholder={prb ? "— tidak dipakai —" : "Cari poli spesialistik…"}
                cariPlaceholder="Ketik nama atau kode poli…"
                invalid={!!galat.poli}
                describedBy={desc("poli")}
                disabled={terkunci || prb}
              />
            </Bidang>
          </div>
        </CardContent>
      </Card>

      {/* ── Waktu ── */}
      <Card className="gap-3 py-3">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <CalendarClock aria-hidden className="size-3.5 text-sky-700" /> Waktu
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 px-4 @lg:grid-cols-2">
          <Bidang
            label="Tanggal rujukan"
            wajib
            htmlFor={idField(idDasar, "tglRujukan")}
            petunjuk={konteks.sep ? `Tidak boleh sebelum tanggal SEP ${fmtTgl(konteks.sep.tglSep)} dan tidak melewati hari ini.` : "Tidak melewati hari ini."}
            galat={<Galat id={idGalat(idDasar, "tglRujukan")} pesan={galat.tglRujukan} />}
          >
            <DatePicker
              id={idField(idDasar, "tglRujukan")}
              value={isian.tglRujukan}
              onChange={(v) => ubah({ tglRujukan: v }, "tglRujukan")}
              clearable={false}
              invalid={!!galat.tglRujukan}
              ariaDescribedBy={desc("tglRujukan")}
            />
          </Bidang>
          <Bidang
            label="Rencana kunjungan"
            wajib
            htmlFor={idField(idDasar, "tglRencana")}
            petunjuk={berlaku ? <>Rujukan berlaku s.d. <span className="font-medium text-slate-700">{fmtTgl(berlaku)}</span> ({MASA_BERLAKU_HARI} hari).</> : undefined}
            galat={<Galat id={idGalat(idDasar, "tglRencana")} pesan={galat.tglRencana} />}
          >
            <DatePicker
              id={idField(idDasar, "tglRencana")}
              value={isian.tglRencana}
              onChange={(v) => ubah({ tglRencana: v }, "tglRencana")}
              clearable={false}
              placeholder="Pilih tanggal"
              invalid={!!galat.tglRencana}
              ariaDescribedBy={desc("tglRencana")}
            />
            {isian.tglRujukan && !terkunci && (
              <div className="flex flex-wrap gap-1" role="group" aria-label="Pintasan rencana kunjungan">
                {pintas.map((p) => {
                  const nilai = tambahHari(isian.tglRujukan, p.n);
                  return (
                    <Button
                      key={p.label}
                      type="button"
                      variant="outline"
                      size="xs"
                      aria-pressed={isian.tglRencana === nilai}
                      onClick={() => ubah({ tglRencana: nilai }, "tglRencana")}
                      className={cn("h-5 px-1.5 text-[10.5px] font-normal", isian.tglRencana === nilai && "border-sky-300 bg-sky-50 text-sky-800", SENTUH)}
                    >
                      {p.label}
                    </Button>
                  );
                })}
              </div>
            )}
          </Bidang>
        </CardContent>
      </Card>

      {/* ── Diagnosa & catatan ── */}
      <Card className="gap-3 py-3">
        <CardHeader className="px-4">
          <CardTitle className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <FileText aria-hidden className="size-3.5 text-sky-700" /> Diagnosa &amp; catatan
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-4">
          <fieldset className="flex flex-col gap-1.5" disabled={terkunci}>
            <legend className="mb-1.5 text-[11px] font-medium text-slate-600">
              Diagnosa rujukan <span className="font-normal text-slate-500">(satu kode ICD-10)</span>
            </legend>
            {konteks.diagnosa.length === 0 ? (
              <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800 ring-1 ring-amber-200">
                <Info aria-hidden className="mt-px size-3.5 shrink-0" />
                Kunjungan ini belum punya diagnosa. Isi dulu di tab Diagnosa, lalu kembali ke sini.
              </p>
            ) : (
              <RadioGroup
                id={idField(idDasar, "diagKode")}
                value={isian.diagKode}
                onValueChange={(v) => ubah({ diagKode: v }, "diagKode")}
                aria-describedby={desc("diagKode")}
                className="flex flex-col gap-1"
              >
                {konteks.diagnosa.map((d) => {
                  const dipilih = isian.diagKode === d.kode;
                  return (
                    <RadioGroupPrimitive.Item
                      key={d.id}
                      value={d.kode}
                      className={cn(
                        "flex min-w-0 items-center gap-2 rounded-md bg-white px-2.5 py-1.5 text-left ring-1 ring-slate-200 transition-[background-color,box-shadow]",
                        "hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500",
                        dipilih && "bg-sky-50 ring-2 ring-sky-600 hover:bg-sky-50",
                      )}
                    >
                      <span aria-hidden className={cn("grid size-3.5 shrink-0 place-items-center rounded-full border border-slate-300 bg-white", dipilih && "border-sky-600 bg-sky-600 text-white")}>
                        {dipilih && <Check className="size-2.5" strokeWidth={3} />}
                      </span>
                      <span className="w-12 shrink-0 text-[11px] font-semibold tabular-nums text-slate-700">{d.kode}</span>
                      <span className="min-w-0 flex-1 truncate text-[11.5px] text-slate-800">{d.nama}</span>
                      <span className={cn("shrink-0 rounded px-1.5 py-px text-[10px] ring-1", d.tipe === "Utama" ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-50 text-slate-600 ring-slate-200")}>
                        {d.tipe}
                      </span>
                    </RadioGroupPrimitive.Item>
                  );
                })}
              </RadioGroup>
            )}
            <Galat id={idGalat(idDasar, "diagKode")} pesan={konteks.diagnosa.length ? galat.diagKode : undefined} />
          </fieldset>

          <div className="flex flex-col gap-1">
            <Label htmlFor={`${idDasar}-catatan`} className="text-[11px] font-medium text-slate-600">
              Catatan <span className="font-normal text-slate-500">(alasan rujuk, tatalaksana yang sudah diberikan)</span>
            </Label>
            <Textarea
              id={`${idDasar}-catatan`}
              value={isian.catatan}
              maxLength={CATATAN_MAKS}
              disabled={terkunci}
              onChange={(e) => ubah({ catatan: e.target.value })}
              placeholder="Mis. Butuh kateterisasi jantung — fasilitas cath lab tidak tersedia. Sudah diberi aspirin 320 mg, clopidogrel 300 mg."
              aria-describedby={`${idDasar}-catatan-sisa`}
              className="min-h-20 bg-white text-xs"
            />
            <p id={`${idDasar}-catatan-sisa`} className={cn("text-right text-[10.5px] tabular-nums", sisaCatatan < 50 ? "text-amber-700" : "text-slate-400")}>
              Sisa {sisaCatatan} karakter
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
