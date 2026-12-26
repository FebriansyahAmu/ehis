"use client";

// Satu tindakan yang dipilih di form Implementasi: status pelaksanaan → respon pasien (dilakukan)
// atau alasan (ditunda / tidak dilakukan) → sifat (mandiri / kolaborasi / delegasi + pemberi
// instruksi). Galat ditampilkan hanya sesudah percobaan simpan (prop `galat`).

import { X } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  ALASAN_TIDAK, KETERANGAN_SIFAT, LABEL_ALASAN, LABEL_SIFAT, SIFAT_TINDAKAN, STATUS_PELAKSANAAN,
  type GalatItem, type ImplementasiItemDraft,
} from "@/lib/keperawatan/implementasi/aturanImplementasi";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import type { DaftarDokter } from "@/components/shared/dokter/useDokterKunjungan";
import { FRASA_RESPON, KATEGORI_UI, STATUS_UI } from "./implementasiUi";

export interface ItemDraft extends ImplementasiItemDraft {
  key: string;
  dariRencana: boolean;
}

interface Props {
  item: ItemDraft;
  idBase: string;
  daftarDokter: DaftarDokter;
  galat?: GalatItem;
  onChange: (patch: Partial<ItemDraft>) => void;
  onLepas: () => void;
}

const radioCls = "relative inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-teal-500/50";

export default function TindakanItem({ item, idBase, daftarDokter, galat, onChange, onLepas }: Props) {
  const k = KATEGORI_UI[item.kategori];
  const dilakukan = item.status === "Dilakukan";
  const idRespon = `${idBase}-respon`;
  const idAlasanCat = `${idBase}-alasan-cat`;
  const idPemberi = `${idBase}-pemberi`;

  function tempelFrasa(f: string) {
    const kini = (item.respon ?? "").trim();
    onChange({ respon: kini ? `${kini}${/[.!?]$/.test(kini) ? " " : ". "}${f}` : f });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-xs">
      <div className="flex items-start gap-2">
        <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", k.dot)} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium leading-snug text-slate-800">{item.tindakan}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">
            <span className={k.text}>{k.label}</span>
            {!item.dariRencana && <> · di luar rencana</>}
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon-xs" onClick={onLepas} aria-label={`Batal pilih: ${item.tindakan}`}
          className="text-slate-400 hover:text-slate-700">
          <X aria-hidden="true" />
        </Button>
      </div>

      {/* Status pelaksanaan */}
      <fieldset className="mt-2">
        <legend className="sr-only">Status pelaksanaan</legend>
        <div className="flex flex-wrap gap-1">
          {STATUS_PELAKSANAAN.map((s) => (
            <label key={s} className={cn(radioCls, item.status === s ? STATUS_UI[s].aktif : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>
              <input type="radio" className="sr-only" name={`${idBase}-status`} value={s}
                checked={item.status === s} onChange={() => onChange({ status: s })} />
              {STATUS_UI[s].label}
            </label>
          ))}
        </div>
      </fieldset>

      {dilakukan ? (
        <div className="mt-2">
          <label htmlFor={idRespon} className="mb-1 block text-[11px] font-semibold text-slate-600">
            Respon pasien <span className="text-red-600" aria-hidden="true">*</span>
          </label>
          <Textarea id={idRespon} rows={2} value={item.respon ?? ""} required
            onChange={(e) => onChange({ respon: e.target.value })}
            placeholder="Respon subjektif / objektif sesudah tindakan…"
            aria-invalid={!!galat?.respon || undefined}
            aria-describedby={galat?.respon ? `${idRespon}-g` : undefined}
            className="min-h-14 text-xs" />
          {galat?.respon && <p id={`${idRespon}-g`} className="mt-1 text-[11px] text-red-600">{galat.respon}</p>}
          <div className="mt-1 flex flex-wrap gap-1" aria-label="Frasa cepat">
            {FRASA_RESPON[item.kategori].map((f) => (
              <button key={f} type="button" onClick={() => tempelFrasa(f)}
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 transition-colors hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-teal-500">
                + {f.trim()}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <fieldset className="mt-2" aria-describedby={galat?.alasan ? `${idBase}-alasan-g` : undefined}>
          <legend className="mb-1 text-[11px] font-semibold text-slate-600">
            {item.status === "Ditunda" ? "Alasan ditunda" : "Alasan tidak dilakukan"} <span className="text-red-600" aria-hidden="true">*</span>
          </legend>
          <div className="flex flex-wrap gap-1">
            {ALASAN_TIDAK.map((a) => (
              <label key={a} className={cn(radioCls,
                item.alasan === a ? "border-amber-500 bg-amber-50 text-amber-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>
                <input type="radio" className="sr-only" name={`${idBase}-alasan`} value={a}
                  data-galat={galat?.alasan ? "" : undefined}
                  checked={item.alasan === a} onChange={() => onChange({ alasan: a })} />
                {LABEL_ALASAN[a]}
              </label>
            ))}
          </div>
          {galat?.alasan && <p id={`${idBase}-alasan-g`} className="mt-1 text-[11px] text-red-600">{galat.alasan}</p>}
          <label htmlFor={idAlasanCat} className="sr-only">Keterangan alasan</label>
          <Input id={idAlasanCat} value={item.alasanCatatan ?? ""}
            onChange={(e) => onChange({ alasanCatatan: e.target.value })}
            placeholder={item.alasan === "Lainnya" ? "Jelaskan alasannya (wajib)" : "Keterangan tambahan (opsional)"}
            aria-invalid={!!galat?.alasanCatatan || undefined}
            aria-describedby={galat?.alasanCatatan ? `${idAlasanCat}-g` : undefined}
            className="mt-1.5 h-7 text-xs" />
          {galat?.alasanCatatan && <p id={`${idAlasanCat}-g`} className="mt-1 text-[11px] text-red-600">{galat.alasanCatatan}</p>}
        </fieldset>
      )}

      {/* Sifat tindakan */}
      <fieldset className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <legend className="sr-only">Sifat tindakan</legend>
        <span className="text-[10px] font-semibold text-slate-400" aria-hidden="true">Sifat</span>
        {SIFAT_TINDAKAN.map((s) => (
          <label key={s} title={KETERANGAN_SIFAT[s]} className={cn(radioCls, "px-1.5 py-0.5 text-[10px]",
            item.sifat === s ? "border-teal-500 bg-teal-50 text-teal-800" : "border-transparent text-slate-500 hover:bg-slate-50")}>
            <input type="radio" className="sr-only" name={`${idBase}-sifat`} value={s}
              checked={item.sifat === s} onChange={() => onChange({ sifat: s, pemberiInstruksi: "", pemberiInstruksiId: undefined })} />
            {LABEL_SIFAT[s]}
          </label>
        ))}
      </fieldset>
      {item.sifat && item.sifat !== "Mandiri" && (
        <div className="mt-1.5">
          <label htmlFor={idPemberi} className="mb-1 block text-[11px] font-semibold text-slate-600">
            {item.sifat === "Delegasi" ? "Dokter pemberi instruksi" : "Berkolaborasi dengan"}
            {item.sifat === "Delegasi" && <span className="text-red-600" aria-hidden="true"> *</span>}
          </label>
          {item.sifat === "Delegasi" ? (
            <PilihDokter id={idPemberi} daftar={daftarDokter} pegawaiId={item.pemberiInstruksiId ?? ""} nama={item.pemberiInstruksi ?? ""}
              salah={!!galat?.pemberiInstruksi} describedBy={galat?.pemberiInstruksi ? `${idPemberi}-g` : `${idPemberi}-h`}
              onPilih={(d) => onChange({ pemberiInstruksi: d.nama, pemberiInstruksiId: d.pegawaiId })} />
          ) : (
            <Input id={idPemberi} value={item.pemberiInstruksi ?? ""}
              onChange={(e) => onChange({ pemberiInstruksi: e.target.value })}
              placeholder="Misalnya ahli gizi atau fisioterapis"
              aria-describedby={`${idPemberi}-h`}
              className="h-7 text-xs" />
          )}
          {galat?.pemberiInstruksi
            ? <p id={`${idPemberi}-g`} className="mt-1 text-[11px] text-red-600">{galat.pemberiInstruksi}</p>
            : <p id={`${idPemberi}-h`} className="mt-1 text-[10px] text-slate-400">{KETERANGAN_SIFAT[item.sifat]}</p>}
        </div>
      )}
    </div>
  );
}
