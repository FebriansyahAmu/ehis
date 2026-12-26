"use client";

// Dialog "Selesaikan Kunjungan" (pintu cepat dari header IGD/RI): disposisi + waktu + kondisi +
// catatan, dengan konfirmasi "rekam medis terkunci". Disposisi lengkap per jenis (SPRI, APS,
// kematian) tetap lewat tab Pasien Pulang.
// Sesudah Batal Selesai "ubah data kepulangan", isian diambil dari data kepulangan lama
// (`sebelumnya`) — petugas cukup mengganti yang salah, bukan mengisi dari nol.

import { useId, useState } from "react";
import { CheckCircle2, Lock, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";
import { Input } from "@/components/ui/input";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { nowInputValue } from "@/components/shared/inputs/DateTimePicker";
import { PeringatanDraf } from "@/components/shared/draf/PeringatanDraf";
import KeluhanKodeWarning from "@/components/shared/medical-records/KeluhanKodeWarning";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import { galatWaktuSelesai } from "@/lib/kunjungan/waktuSelesai";
import type { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";
import { useDokterKunjungan } from "@/components/shared/dokter/useDokterKunjungan";
import { FormKematian } from "@/components/igd/tabs/pasienPulang/FormKematian";
import { isianKematianAwal, periksaKematian } from "@/components/igd/tabs/pasienPulang/isianKematian";
import { adalahUuid } from "@/lib/core/uuid";
import { toLocalInputValue } from "@/lib/time/localTime";
import { fmtWaktu, JENIS_DISPOSISI_LABEL, type DisposisiDTO } from "./selesaiShared";

const JENIS: DisposisiInput["jenis"][] = ["Pulang", "Rawat_Inap", "Rujuk", "APS", "Meninggal"];
const KONDISI = ["Baik", "Sedang", "Buruk", "Kritis"];

type Galat = Partial<Record<"jenis" | "waktu" | "kematian" | "kondisi" | "ack", string>>;

function Pilihan({
  name, nilai, pilih, label, onPilih,
}: { name: string; nilai: string; pilih: boolean; label: string; onPilih: () => void }) {
  return (
    <label
      className={cn(
        "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition has-focus-visible:ring-2 has-focus-visible:ring-emerald-300",
        pilih ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
      )}
    >
      <input type="radio" name={name} value={nilai} checked={pilih} onChange={onPilih} className="sr-only" />
      {label}
    </label>
  );
}

export default function SelesaikanDialog({
  patientName,
  kunjunganId,
  sebelumnya,
  excludeJenis,
  hariLayanan,
  diterimaAt,
  onSubmit,
  onClose,
}: {
  patientName: string;
  /** Kunjungan (UUID) — untuk peringatan keluhan utama belum berkode SNOMED (FG-93). */
  kunjunganId?: string;
  /** Data kepulangan lama (sesudah Batal Selesai "ubah data kepulangan") → isian awal. */
  sebelumnya?: DisposisiDTO | null;
  /** Jenis yang tak berlaku di unit ini (mis. RI menyembunyikan "Rawat_Inap"). */
  excludeJenis?: DisposisiInput["jenis"][];
  hariLayanan?: string;
  diterimaAt?: string | null;
  onSubmit: (disposisi: DisposisiInput, waktuSelesai: string) => Promise<void> | void;
  onClose: () => void;
}) {
  const uid = useId();
  const jenisOpsi = JENIS.filter((j) => !excludeJenis?.includes(j));
  const [jenis, setJenis] = useState<DisposisiInput["jenis"] | null>(
    sebelumnya && jenisOpsi.includes(sebelumnya.jenis) ? sebelumnya.jenis : null,
  );
  // Tanggal = PilihTanggal (Popover shadcn), jam diketik "HH:mm".
  const [awalWaktu] = useState(nowInputValue); // "YYYY-MM-DDTHH:mm" jam dinding lokal
  const hariIni = awalWaktu.slice(0, 10);
  const diterima = toLocalInputValue(diterimaAt);
  const hariKeluar = hariLayanan && hariLayanan < hariIni ? hariLayanan : hariIni;
  const terlewat = hariKeluar !== hariIni;
  const [tgl, setTgl] = useState(hariKeluar);
  const [jam, setJam] = useState(terlewat ? "" : awalWaktu.slice(11, 16));
  const jamValid = /^([01]\d|2[0-3]):[0-5]\d$/.test(jam);
  const waktu = tgl && jamValid ? `${tgl}T${jam}` : "";
  const [kondisi, setKondisi] = useState<string | null>(sebelumnya?.kondisiUmum || null);
  const [catatan, setCatatan] = useState(sebelumnya?.catatan ?? sebelumnya?.instruksi ?? "");
  const [kematian, setKematian] = useState(() => isianKematianAwal(sebelumnya?.kematian));
  const dokter = useDokterKunjungan(adalahUuid(kunjunganId ?? "") ? kunjunganId! : null);
  const [ack, setAck] = useState(false);
  const [saving, setSaving] = useState(false);
  const [galat, setGalat] = useState<Galat>({});

  // Kondisi lama dari tab Pasien Pulang bisa di luar 4 pilihan cepat → tetap ditawarkan.
  const kondisiOpsi = kondisi && !KONDISI.includes(kondisi) ? [kondisi, ...KONDISI] : KONDISI;

  async function submit() {
    if (saving) return;
    const g: Galat = {};
    if (!jenis) g.jenis = "Pilih disposisi.";
    if (!tgl) g.waktu = "Pilih tanggal selesai.";
    else if (!jamValid) g.waktu = "Tulis jam dengan format JJ:MM, mis. 14:30.";
    else g.waktu = galatWaktuSelesai(waktu, { diterima, kini: nowInputValue(), disposisi: jenis }) ?? undefined;
    const hasilKematian = jenis === "Meninggal" ? periksaKematian(kematian) : null;
    if (hasilKematian && "galat" in hasilKematian) g.kematian = "Lengkapi data kematian.";
    if (!kondisi) g.kondisi = "Pilih kondisi umum.";
    if (!ack) g.ack = "Centang konfirmasi untuk mengunci rekam medis.";
    setGalat(g);
    const pertama = (["jenis", "waktu", "kematian", "kondisi", "ack"] as const).find((k) => g[k]);
    if (pertama === "kematian") {
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-kematian="${uid}"] :is(input, textarea, button)[aria-invalid=true], [data-kematian="${uid}"] [aria-invalid=true] button`)?.focus());
      return;
    }
    if (pertama) {
      document.getElementById(`${uid}-${pertama === "waktu" && tgl ? "jam" : pertama}`)?.focus();
      return;
    }
    try {
      setSaving(true);
      await onSubmit(
        {
          jenis: jenis!,
          kondisiUmum: kondisi!,
          // Bawa data lama yang tak ada di dialog ini agar tidak hilang saat menyelesaikan ulang.
          dokterId: sebelumnya?.dokterId,
          kematian: hasilKematian && "data" in hasilKematian ? hasilKematian.data : undefined,
          diagnosaKeluar: sebelumnya?.diagnosaKeluar,
          instruksi: catatan.trim() || undefined,
          catatan: catatan.trim() || undefined,
        },
        waktu,
      );
      onClose();
    } catch {
      /* toast oleh pemanggil; dialog tetap terbuka */
    } finally {
      setSaving(false);
    }
  }

  const ketWaktu = galat.waktu ? `${uid}-waktu-galat` : terlewat ? `${uid}-waktu-ket` : undefined;
  const galatTeks = (k: keyof Galat) =>
    galat[k] ? <p id={`${uid}-${k}-galat`} className="text-[11px] text-red-600">{galat[k]}</p> : null;

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent data-accent="emerald" className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain p-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Selesaikan kunjungan</DialogTitle>
          <DialogDescription className="text-xs">{patientName}</DialogDescription>
        </DialogHeader>

        {sebelumnya && (
          <p className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-900">
            Diisi dari data kepulangan sebelumnya ({JENIS_DISPOSISI_LABEL[sebelumnya.jenis]},
            keluar {fmtWaktu(sebelumnya.waktuKeluar)}). Ganti yang perlu, lalu tetapkan waktu selesai baru.
          </p>
        )}

        <fieldset className="flex flex-col gap-1.5" aria-describedby={galat.jenis ? `${uid}-jenis-galat` : undefined}>
          <legend className="mb-1.5 text-xs font-semibold text-slate-700">
            Disposisi <span className="text-red-500">*</span>
          </legend>
          <div id={`${uid}-jenis`} tabIndex={-1} className="flex flex-wrap gap-1.5 outline-none">
            {jenisOpsi.map((j) => (
              <Pilihan key={j} name={`${uid}-jenis-r`} nilai={j} pilih={jenis === j}
                label={JENIS_DISPOSISI_LABEL[j]} onPilih={() => setJenis(j)} />
            ))}
          </div>
          {galatTeks("jenis")}
        </fieldset>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-xs font-semibold text-slate-700">
            {jenis === "Meninggal" ? "Waktu meninggal" : "Waktu selesai"} <span className="text-red-500">*</span>
          </legend>
          <div className="flex flex-wrap items-center gap-2">
            <PilihTanggal
              id={`${uid}-waktu`}
              value={tgl}
              onChange={setTgl}
              min={hariLayanan}
              max={hariIni}
              hariIni={hariIni}
              invalid={!!galat.waktu && !tgl}
              describedBy={ketWaktu}
              className="w-44"
            />
            <label htmlFor={`${uid}-jam`} className="sr-only">Jam selesai</label>
            <Input
              id={`${uid}-jam`}
              value={jam}
              onChange={(e) => setJam(e.target.value.replace(/[^\d:]/g, "").slice(0, 5))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="JJ:MM"
              aria-invalid={(!!galat.waktu && !!tgl) || undefined}
              aria-describedby={ketWaktu}
              className="h-8 w-20 text-xs tabular-nums"
            />
            {!terlewat && (
              <Button
                variant="ghost"
                size="xs"
                type="button"
                onClick={() => { const n = nowInputValue(); setTgl(n.slice(0, 10)); setJam(n.slice(11, 16)); }}
              >
                Sekarang
              </Button>
            )}
          </div>
          {terlewat && (
            <p id={`${uid}-waktu-ket`} className="text-[11px] text-slate-600">
              Kunjungan ini tanggal {teksTanggal(hariKeluar)}. Tulis jam pasien selesai diperiksa pada hari itu.
            </p>
          )}
          {galatTeks("waktu")}
        </fieldset>

        {jenis === "Meninggal" && (
          <div data-kematian={uid}>
            <FormKematian isian={kematian} onUbah={setKematian} dokter={dokter} tampilGalat={!!galat.kematian} />
          </div>
        )}

        <fieldset className="flex flex-col gap-1.5" aria-describedby={galat.kondisi ? `${uid}-kondisi-galat` : undefined}>
          <legend className="mb-1.5 text-xs font-semibold text-slate-700">
            Kondisi umum <span className="text-red-500">*</span>
          </legend>
          <div id={`${uid}-kondisi`} tabIndex={-1} className="flex flex-wrap gap-1.5 outline-none">
            {kondisiOpsi.map((k) => (
              <Pilihan key={k} name={`${uid}-kondisi-r`} nilai={k} pilih={kondisi === k}
                label={k} onPilih={() => setKondisi(k)} />
            ))}
          </div>
          {galatTeks("kondisi")}
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${uid}-catatan`} className="text-xs font-semibold text-slate-700">
            Catatan / instruksi <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <textarea
            id={`${uid}-catatan`}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            rows={2}
            placeholder="Instruksi pulang / kontrol…"
            className="w-full resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-xs outline-none transition focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        {/* Peringatan non-blokir: keluhan utama belum berkode (SatuSehat) — FG-93 */}
        {kunjunganId && <KeluhanKodeWarning kunjunganId={kunjunganId} />}
        {kunjunganId && <PeringatanDraf subjek={kunjunganId} />}

        <div className="flex flex-col gap-1">
          <label className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
            <input
              id={`${uid}-ack`}
              type="checkbox"
              checked={ack}
              onChange={(e) => { setAck(e.target.checked); if (e.target.checked) setGalat((g) => ({ ...g, ack: undefined })); }}
              aria-invalid={!!galat.ack || undefined}
              aria-describedby={galat.ack ? `${uid}-ack-galat` : undefined}
              className="mt-0.5 accent-emerald-600"
            />
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
              <Lock size={12} className="shrink-0" aria-hidden />
              Saya paham rekam medis akan terkunci setelah diselesaikan.
            </span>
          </label>
          {galatTeks("ack")}
        </div>

        <p className="text-[11px] text-slate-500">
          Surat perintah rawat inap dan pernyataan APS diisi di tab <b>Pasien Pulang</b> atau <b>Disposisi</b>.
        </p>

        <DialogFooter className="border-t border-slate-100 pt-3">
          <Button variant="outline" size="xs" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button size="xs" onClick={submit} disabled={saving} className="bg-emerald-600 text-white hover:bg-emerald-700">
            {saving ? <RotateCcw className="animate-spin" /> : <CheckCircle2 />}
            {saving ? "Menyimpan…" : "Selesaikan & kunci"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
