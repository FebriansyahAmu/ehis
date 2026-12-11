"use client";

// Seksi 3 — Penerima informasi & pemberi persetujuan (pasien sendiri / wali-keluarga, penerjemah,
// pertanyaan pasien). Seksi 4 — Keputusan, saksi & waktu. Saksi tenaga medis/kesehatan WAJIB
// (UU 17/2023 Ps. 293 ayat 8); bawaan = akun login.

import { useMemo } from "react";
import { CircleCheck, CircleX, Languages, TriangleAlert, UserRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { AutoTextarea } from "@/components/shared/medical-records/cppt/AutoTextarea";
import { useStatusEnum } from "@/components/shared/enum/useStatusEnum";
import { HUBUNGAN_SENDIRI, type FieldIc } from "@/lib/informed-consent/aturanIc";
import { cn } from "@/lib/ui/utils";
import { Bidang, Galat, KartuPilihan, Seksi, idField, idGalat } from "./icUi";
import type { ICPatient, IsianIc } from "./icForm";

export interface SeksiPersetujuanProps {
  idDasar: string;
  isian: IsianIc;
  ubah: (patch: Partial<IsianIc>, field?: FieldIc) => void;
  galat: Partial<Record<FieldIc, string>>;
  patient: ICPatient;
}

const INPUT = "h-8 bg-white text-xs";
const AREA = "min-h-14 max-h-40 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[12.5px] leading-snug text-slate-900 outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1";
const HUBUNGAN_CADANGAN = ["Suami", "Istri", "Ayah", "Ibu", "Anak", "Saudara Kandung", "Wali"];

export function SeksiPenerima({ idDasar, isian, ubah, galat, patient }: SeksiPersetujuanProps) {
  const { labels } = useStatusEnum("hubungan-keluarga");
  const opsi = useMemo(() => [HUBUNGAN_SENDIRI, ...(labels.length ? labels : HUBUNGAN_CADANGAN)], [labels]);
  const sendiri = isian.penandaHubungan === HUBUNGAN_SENDIRI;
  const gNama = galat["penanda.nama"];
  const gPj = galat.penerjemah;

  return (
    <Seksi
      nomor={3}
      judul="Penerima informasi & pemberi persetujuan"
      ket="Pasien dewasa yang sadar memberi persetujuan sendiri. Bila tidak cakap, persetujuan diberikan oleh yang mewakili (keluarga terdekat/wali)."
    >
      <Bidang label="Hubungan dengan pasien" wajib>
        <RadioGroup
          id={idField(idDasar, "penanda.hubungan")}
          value={isian.penandaHubungan}
          onValueChange={(v) => ubah({ penandaHubungan: v }, "penanda.hubungan")}
          aria-label="Hubungan dengan pasien"
          className="grid grid-cols-2 gap-1.5 @md:grid-cols-3 @3xl:grid-cols-4"
        >
          {opsi.map((o) => <KartuPilihan key={o} value={o} label={o} dipilih={isian.penandaHubungan === o} />)}
        </RadioGroup>
      </Bidang>

      {sendiri ? (
        <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 px-3 py-2">
          <UserRound aria-hidden className="size-4 shrink-0 text-slate-500" />
          <p className="min-w-0 text-[12px] text-slate-700">
            <span className="font-medium text-slate-900">{patient.name}</span>
            <span className="text-slate-500">
              {" · "}{patient.noRM}
              {patient.gender && ` · ${patient.gender === "L" ? "Laki-laki" : "Perempuan"}`}
              {patient.age != null && ` · ${patient.age} th`}
            </span>
            <span className="block text-[10.5px] text-slate-500">Identitas diambil dari data pasien saat disimpan.</span>
          </p>
        </div>
      ) : (
        <div className="grid gap-3 @2xl:grid-cols-2">
          <Bidang
            label="Nama pemberi persetujuan" wajib htmlFor={idField(idDasar, "penanda.nama")}
            galat={<Galat id={idGalat(idDasar, "penanda.nama")} pesan={gNama} />}
          >
            <Input
              id={idField(idDasar, "penanda.nama")}
              value={isian.penandaNama}
              onChange={(e) => ubah({ penandaNama: e.target.value }, "penanda.nama")}
              aria-invalid={!!gNama || undefined}
              aria-describedby={gNama ? idGalat(idDasar, "penanda.nama") : undefined}
              placeholder="Sesuai KTP"
              autoComplete="off"
              className={INPUT}
            />
          </Bidang>
          <Bidang label="Jenis kelamin">
            <RadioGroup
              value={isian.penandaJk}
              onValueChange={(v) => ubah({ penandaJk: v as "L" | "P" })}
              aria-label="Jenis kelamin pemberi persetujuan"
              className="grid grid-cols-2 gap-1.5"
            >
              <KartuPilihan value="L" label="Laki-laki" dipilih={isian.penandaJk === "L"} />
              <KartuPilihan value="P" label="Perempuan" dipilih={isian.penandaJk === "P"} />
            </RadioGroup>
          </Bidang>
          <Bidang label="Tanggal lahir" htmlFor={`${idDasar}-tgl-lahir`}>
            <DatePicker id={`${idDasar}-tgl-lahir`} value={isian.penandaTglLahir} onChange={(v) => ubah({ penandaTglLahir: v })} />
          </Bidang>
        </div>
      )}

      <div className="grid gap-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Bidang label="Alamat pemberi persetujuan" htmlFor={`${idDasar}-alamat`}>
          <Input id={`${idDasar}-alamat`} value={isian.penandaAlamat} onChange={(e) => ubah({ penandaAlamat: e.target.value })} placeholder="Opsional" className={INPUT} />
        </Bidang>
        <Bidang label="No. telepon" htmlFor={`${idDasar}-telp`}>
          <Input id={`${idDasar}-telp`} type="tel" inputMode="tel" value={isian.penandaTelepon} onChange={(e) => ubah({ penandaTelepon: e.target.value })} placeholder="Opsional" className={cn(INPUT, "tabular-nums")} />
        </Bidang>
      </div>

      <div className="flex flex-col gap-2 rounded-lg bg-slate-50 px-3 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor={`${idDasar}-pj`} className="flex items-center gap-1.5 text-[12px] font-medium text-slate-700">
            <Languages aria-hidden className="size-3.5 text-slate-500" /> Penjelasan melalui penerjemah
          </Label>
          <Switch id={`${idDasar}-pj`} checked={isian.pakaiPenerjemah} onCheckedChange={(v) => ubah({ pakaiPenerjemah: v }, "penerjemah")} />
        </div>
        {isian.pakaiPenerjemah && (
          <div className="grid gap-2 @2xl:grid-cols-2" id={idField(idDasar, "penerjemah")} tabIndex={-1}>
            <Input aria-label="Nama penerjemah" value={isian.penerjemahNama} onChange={(e) => ubah({ penerjemahNama: e.target.value }, "penerjemah")} placeholder="Nama penerjemah" className={INPUT} aria-invalid={!!gPj || undefined} />
            <Input aria-label="Bahasa" value={isian.penerjemahBahasa} onChange={(e) => ubah({ penerjemahBahasa: e.target.value }, "penerjemah")} placeholder="Bahasa (mis. Jawa, Isyarat)" className={INPUT} aria-invalid={!!gPj || undefined} />
            <Galat id={idGalat(idDasar, "penerjemah")} pesan={gPj} />
          </div>
        )}
      </div>

      <Bidang label="Pertanyaan pasien/keluarga & jawaban" htmlFor={`${idDasar}-tanya`} petunjuk="Catat hal yang ditanyakan dan penjelasan yang diberikan (opsional).">
        <AutoTextarea id={`${idDasar}-tanya`} value={isian.pertanyaanPasien} onChange={(e) => ubah({ pertanyaanPasien: e.target.value })} maxLength={2000} rows={2} className={AREA} />
      </Bidang>
    </Seksi>
  );
}

export function SeksiKeputusan({ idDasar, isian, ubah, galat }: Omit<SeksiPersetujuanProps, "patient">) {
  const gKep = galat.keputusan;
  const gSaksi = galat.saksiPetugas;
  const gWaktu = galat.waktu;
  const menolak = isian.keputusan === "menolak";

  return (
    <Seksi nomor={4} judul="Keputusan, saksi & waktu" ket="Keputusan pasien/wali setelah menerima penjelasan, disaksikan tenaga medis atau tenaga kesehatan.">
      <Bidang label="Keputusan" wajib galat={<Galat id={idGalat(idDasar, "keputusan")} pesan={gKep} />}>
        <RadioGroup
          id={idField(idDasar, "keputusan")}
          value={isian.keputusan}
          onValueChange={(v) => ubah({ keputusan: v as "setuju" | "menolak" }, "keputusan")}
          aria-label="Keputusan"
          aria-describedby={gKep ? idGalat(idDasar, "keputusan") : undefined}
          className="grid gap-1.5 @md:grid-cols-2"
        >
          <KartuPilihan value="setuju" nada="emerald" dipilih={isian.keputusan === "setuju"}
            ikon={<CircleCheck aria-hidden className="size-3.5 text-emerald-700" />}
            label="Setuju" ket="Pasien/wali menyetujui tindakan yang dijelaskan." />
          <KartuPilihan value="menolak" nada="red" dipilih={menolak}
            ikon={<CircleX aria-hidden className="size-3.5 text-red-700" />}
            label="Menolak" ket="Pasien/wali menolak; akibat penolakan menjadi tanggung jawab pasien." />
        </RadioGroup>
      </Bidang>

      {menolak && (
        <div className="flex flex-col gap-2 rounded-lg bg-red-50 px-3 py-2.5">
          <p className="flex items-start gap-1.5 text-[11.5px] leading-snug text-red-800">
            <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            Pastikan butir <strong className="font-semibold">Risiko bila tindakan tidak dilakukan</strong> sudah dijelaskan. Penolakan tidak memutus hubungan dokter–pasien; tawarkan alternatif.
          </p>
          <Bidang label="Alasan penolakan" htmlFor={`${idDasar}-alasan`} petunjuk="Opsional — catat bila pasien/wali bersedia menyampaikan.">
            <AutoTextarea id={`${idDasar}-alasan`} value={isian.alasanTolak} onChange={(e) => ubah({ alasanTolak: e.target.value })} maxLength={2000} rows={2} className={AREA} />
          </Bidang>
        </div>
      )}

      <div className="grid gap-3 @2xl:grid-cols-3">
        <Bidang
          label="Saksi tenaga medis/kesehatan" wajib htmlFor={idField(idDasar, "saksiPetugas")}
          galat={<Galat id={idGalat(idDasar, "saksiPetugas")} pesan={gSaksi} />}
        >
          <Input
            id={idField(idDasar, "saksiPetugas")}
            value={isian.saksiPetugas}
            onChange={(e) => ubah({ saksiPetugas: e.target.value }, "saksiPetugas")}
            aria-invalid={!!gSaksi || undefined}
            aria-describedby={gSaksi ? idGalat(idDasar, "saksiPetugas") : undefined}
            placeholder="Nama perawat/bidan/dokter"
            className={INPUT}
          />
        </Bidang>
        <Bidang label="Saksi pihak pasien" htmlFor={`${idDasar}-saksi-pasien`} petunjuk="Keluarga yang ikut menyaksikan (opsional).">
          <Input id={`${idDasar}-saksi-pasien`} value={isian.saksiPasien} onChange={(e) => ubah({ saksiPasien: e.target.value })} placeholder="Opsional" className={INPUT} />
        </Bidang>
        <Bidang
          label="Tanggal & jam" wajib htmlFor={idField(idDasar, "waktu")}
          galat={<Galat id={idGalat(idDasar, "waktu")} pesan={gWaktu} />}
        >
          <DateTimePicker id={idField(idDasar, "waktu")} value={isian.waktu} onChange={(v) => ubah({ waktu: v }, "waktu")} />
        </Bidang>
      </div>
    </Seksi>
  );
}
