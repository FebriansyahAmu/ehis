"use client";

// Dialog tambah / ubah MASALAH rencana asuhan. Tambah: masalah diambil dari data kunjungan yang
// sudah ada (diagnosa keperawatan SDKI → ikut sasaran SLKI + intervensi SIKI perawat; diagnosa
// medis ICD-10) atau ditulis langsung. Validasi saat simpan: galat + fokus ke isian pertama.

import { useRef, useState } from "react";
import { HeartPulse, Loader2, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/ui/utils";
import { Segmen } from "../../riUi";
import { Isian } from "./carePlanUi";
import { useSumberMasalah, type OpsiSumber } from "./useSumberMasalah";
import {
  FASE_CFG, FASE_OPTS, PRIORITAS_CFG, PRIORITAS_OPTS, SUMBER_CFG,
  type CarePlanMasalahDTO, type FaseDTO, type MasalahInput, type PrioritasDTO, type SumberDTO,
} from "./carePlanShared";

interface Props {
  open: boolean;
  onOpenChange: (buka: boolean) => void;
  kunjunganId: string;
  /** Pasien nyata (UUID) — sumber dari DB hanya dimuat bila true. */
  persisted: boolean;
  /** Mode ubah bila diisi. */
  awal?: CarePlanMasalahDTO;
  /** Kode yang sudah ada di rencana (penanda "Sudah di rencana"). */
  kodeTerpakai: Set<string>;
  onSimpan: (input: MasalahInput) => Promise<boolean>;
}

export default function MasalahDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <IsiDialog key={props.awal?.id ?? "baru"} {...props} />}
    </Dialog>
  );
}

function IsiDialog({ onOpenChange, kunjunganId, persisted, awal, kodeTerpakai, onSimpan }: Props) {
  const ubah = !!awal;
  const [sumber, setSumber] = useState<SumberDTO>(awal?.sumber ?? (persisted ? "Keperawatan" : "Manual"));
  const [pilihId, setPilihId] = useState("");
  const [masalah, setMasalah] = useState(awal?.masalah ?? "");
  const [kode, setKode] = useState(awal?.refKode ?? "");
  const [prioritas, setPrioritas] = useState<PrioritasDTO | "">(awal?.prioritas ?? "");
  const [fase, setFase] = useState<FaseDTO | "">(awal?.fase ?? "Admisi");
  const [ikutSasaran, setIkutSasaran] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const masalahRef = useRef<HTMLTextAreaElement>(null);

  const src = useSumberMasalah(kunjunganId, persisted && !ubah);
  const opsi: OpsiSumber[] = sumber === "Diagnosa" ? src.diagnosa : sumber === "Keperawatan" ? src.keperawatan : [];
  const terpilih = opsi.find((o) => o.id === pilihId);
  const dirty = masalah.trim() !== (awal?.masalah ?? "") || kode.trim() !== (awal?.refKode ?? "");

  function pilih(id: string) {
    const o = opsi.find((x) => x.id === id);
    setPilihId(id);
    if (!o) return;
    setMasalah(o.jenis === "Keperawatan" && o.keterangan.startsWith("b.d.") ? `${o.nama} ${o.keterangan}` : o.nama);
    setKode(o.kode);
    setGalat(null);
  }

  async function simpan() {
    if (busy) return;
    if (!masalah.trim()) {
      setGalat("Rumusan masalah wajib diisi.");
      masalahRef.current?.focus();
      return;
    }
    setBusy(true);
    const ok = await onSimpan({
      masalah: masalah.trim(),
      sumber,
      refKode: kode.trim(),
      prioritas: prioritas || undefined,
      fase: fase || undefined,
      goals: !ubah && ikutSasaran && terpilih?.sasaran ? [terpilih.sasaran] : undefined,
    });
    setBusy(false);
    if (ok) onOpenChange(false);
  }

  return (
    <DialogContent
      data-accent="emerald"
      className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-xl"
      showCloseButton={!busy}
      onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}
      onInteractOutside={(e) => { if (busy || dirty) e.preventDefault(); }}
    >
      <DialogHeader className="border-b border-slate-100 px-5 py-4">
        <DialogTitle className="text-base">{ubah ? "Ubah masalah" : "Tambah masalah"}</DialogTitle>
        <DialogDescription className="text-xs">
          Masalah/diagnosis aktif hasil asesmen awal. Ambil dari data yang sudah ada agar tidak ditulis ulang.
        </DialogDescription>
      </DialogHeader>

      <div className="grid content-start gap-4 overflow-y-auto overscroll-contain px-5 py-4">
        <Isian label="Asal masalah">
          <Segmen<SumberDTO>
            label="Asal masalah"
            value={sumber}
            onChange={(v) => { setSumber(v); setPilihId(""); }}
            opsi={(["Keperawatan", "Diagnosa", "Manual"] as SumberDTO[]).map((s) => ({ value: s, label: SUMBER_CFG[s].label }))}
          />
        </Isian>

        {!ubah && sumber !== "Manual" && (
          <DaftarSumber
            sumber={sumber}
            persisted={persisted}
            memuat={src.memuat}
            galatMuat={src.galat}
            opsi={opsi}
            value={pilihId}
            onChange={pilih}
            kodeTerpakai={kodeTerpakai}
          />
        )}

        {terpilih?.sasaran && !ubah && (
          <label className="flex items-start gap-3 rounded-lg bg-teal-50/60 px-3 py-2.5">
            <Switch checked={ikutSasaran} onCheckedChange={setIkutSasaran} className="mt-0.5" />
            <span className="text-xs text-slate-700">
              <span className="font-medium text-slate-900">Sertakan sasaran perawat dari asuhan keperawatan</span>
              <span className="block text-slate-500">
                Kriteria hasil SLKI{terpilih.sasaran.targetWaktu ? ` · ${terpilih.sasaran.targetWaktu}` : ""} · {terpilih.sasaran.intervensi?.length ?? 0} intervensi SIKI
              </span>
            </span>
          </label>
        )}

        <Isian id="rat-masalah" label="Rumusan masalah" wajib galat={galat}>
          <Textarea
            id="rat-masalah"
            ref={masalahRef}
            rows={2}
            value={masalah}
            onChange={(e) => { setMasalah(e.target.value); if (galat) setGalat(null); }}
            aria-invalid={galat ? true : undefined}
            aria-describedby={galat ? "rat-masalah-galat" : undefined}
            placeholder="mis. Penurunan curah jantung b.d. perubahan afterload"
            className="min-h-14 text-sm"
          />
        </Isian>

        <Isian id="rat-kode" label="Kode" bantuan="ICD-10 untuk diagnosa medis, D.xxxx untuk SDKI. Boleh kosong.">
          <Input id="rat-kode" value={kode} onChange={(e) => setKode(e.target.value)} placeholder="mis. I50.0 / D.0008" className="h-8 w-48 text-sm tabular-nums" />
        </Isian>

        <div className="grid gap-4 sm:grid-cols-2">
          <Isian label="Prioritas">
            <Segmen<PrioritasDTO | "">
              label="Prioritas"
              value={prioritas}
              onChange={setPrioritas}
              opsi={[{ value: "", label: "—" }, ...PRIORITAS_OPTS.map((p) => ({ value: p, label: PRIORITAS_CFG[p].label, dot: PRIORITAS_CFG[p].dot }))]}
            />
          </Isian>
          <Isian label="Fase">
            <Segmen<FaseDTO | "">
              label="Fase"
              value={fase}
              onChange={setFase}
              opsi={FASE_OPTS.map((f) => ({ value: f, label: FASE_CFG[f].label }))}
            />
          </Isian>
        </div>
      </div>

      <DialogFooter className="border-t border-slate-100 px-5 py-3">
        <Button size="xs" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Batal</Button>
        <Button size="xs" disabled={busy} onClick={simpan}>
          {busy && <Loader2 className="animate-spin" />}
          {ubah ? "Simpan perubahan" : "Tambah masalah"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

function DaftarSumber({
  sumber, persisted, memuat, galatMuat, opsi, value, onChange, kodeTerpakai,
}: {
  sumber: SumberDTO;
  persisted: boolean;
  memuat: boolean;
  galatMuat: string | null;
  opsi: OpsiSumber[];
  value: string;
  onChange: (id: string) => void;
  kodeTerpakai: Set<string>;
}) {
  const Icon = sumber === "Diagnosa" ? Stethoscope : HeartPulse;
  const asal = sumber === "Diagnosa" ? "tab Diagnosa" : "tab Keperawatan";
  if (!persisted) return <p className="text-xs text-slate-500">Pasien contoh — tulis rumusan masalah di bawah.</p>;
  if (memuat) {
    return (
      <p role="status" className="flex items-center gap-2 text-xs text-slate-500">
        <Loader2 className="size-3.5 animate-spin" /> Memuat data dari {asal}…
      </p>
    );
  }
  if (galatMuat) return <p className="text-xs text-amber-800">{galatMuat} Tulis rumusan masalah di bawah.</p>;
  if (opsi.length === 0) {
    return <p className="text-xs text-slate-500">Belum ada data di {asal}. Tulis rumusan masalah di bawah.</p>;
  }
  return (
    <RadioGroup
      aria-label={`Pilih dari ${asal}`}
      value={value}
      onValueChange={onChange}
      className="grid max-h-56 gap-1.5 overflow-y-auto overscroll-contain pr-1"
    >
      {opsi.map((o) => {
        const sudah = !!o.kode && kodeTerpakai.has(o.kode);
        return (
          <label
            key={o.id}
            className={cn(
              "relative flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 px-3 py-2 transition-colors",
              "hover:bg-slate-50 has-[[data-state=checked]]:border-emerald-500 has-[[data-state=checked]]:bg-emerald-50/50",
            )}
          >
            <RadioGroupItem value={o.id} className="mt-0.5" />
            <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-slate-900">
                {o.kode && <span className="mr-1.5 tabular-nums text-slate-500">{o.kode}</span>}
                {o.nama}
              </span>
              <span className="block truncate text-[11px] text-slate-500">{o.keterangan}</span>
            </span>
            {sudah && <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">Sudah di rencana</span>}
          </label>
        );
      })}
    </RadioGroup>
  );
}
