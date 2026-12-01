"use client";

// Isian SEP yang boleh diubah lewat V-Claim `SEP/2.0/update`, dikelompokkan per bagian:
//   Kelas rawat (rawat inap: naik kelas + pembiayaan) · Layanan rawat jalan (DPJP pelayanan + poli
//   eksekutif) · Diagnosa awal (combobox ICD-10 + saran dari rujukan/kunjungan) · Kontak & catatan ·
//   Penjaminan lain (COB, katarak). Bagian yang berubah diberi lencana "Diubah".
// Semua pilihan = tombol/sakelar terlihat (tanpa dropdown bawaan). Galat tampil sesudah Kirim.

import type { ReactNode } from "react";
import { BedDouble, ClipboardPlus, Phone, ShieldPlus, Stethoscope } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { MEDAN_INPUT, Medan, PilihanRadio } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { RujukanDTO, SepDTO } from "@/lib/schemas/kunjungan";
import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import { cn } from "@/lib/ui/utils";
import { Bagian, Catatan } from "../kecelakaan/kecelakaanShared";
import { PilihDiagnosa, type SaranDiagnosa } from "../rujukan/PilihDiagnosa";
import { getIcdName } from "../rujukan/rujukanTypes";
import { PilihDpjp } from "./PilihDpjp";
import {
  KLS_HAK_LABEL, KLS_NAIK_OPTS, MAKS_CATATAN, PEMBIAYAAN_OPTS,
  type FormSep, type GalatSep, type MedanSep,
} from "./updateSepTypes";

function Diubah({ ya }: { ya: boolean }) {
  return ya ? <BadgeNada tone="amber" titik>Diubah</BadgeNada> : null;
}

export function BarisSakelar({
  id, label, ket, checked, onChange,
}: {
  id: string;
  label: string;
  ket: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3">
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={`${id}-ket`}
        className="mt-0.5 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 data-[state=unchecked]:bg-slate-500"
      />
      <div className="min-w-0">
        <label htmlFor={id} className="text-xs font-medium text-slate-900">{label}</label>
        <p id={`${id}-ket`} className="text-[11px] text-muted-foreground">{ket}</p>
      </div>
    </div>
  );
}

export function SepIsian({
  idDasar: b, sep, rujukan, saranKunjungan, form, set, galat, beda, dpjp, dpjpGalat,
}: {
  idDasar: string;
  sep: SepDTO;
  rujukan: RujukanDTO | null;
  /** Diagnosa masuk kunjungan (bila ada) — jadi saran diagnosa awal. */
  saranKunjungan: SaranDiagnosa | null;
  form: FormSep;
  set: <K extends MedanSep>(k: K, v: FormSep[K]) => void;
  galat: GalatSep;
  beda: ReadonlySet<MedanSep>;
  dpjp: DpjpTersediaDTO[] | null;
  dpjpGalat: boolean;
}) {
  const ranap = sep.jnsPelayanan === "RawatInap";
  const ubah = (...m: MedanSep[]) => m.some((x) => beda.has(x));

  const saran: SaranDiagnosa[] = [];
  if (rujukan?.diagnosaKode) {
    saran.push({ opsi: { code: rujukan.diagnosaKode, name: rujukan.diagnosaNama || getIcdName(rujukan.diagnosaKode) }, sumber: "rujukan" });
  }
  if (saranKunjungan && saranKunjungan.opsi.code !== rujukan?.diagnosaKode) saran.push(saranKunjungan);
  const bedaRujukan = !!rujukan?.diagnosaKode && !!form.diagAwal && form.diagAwal.code.toUpperCase() !== rujukan.diagnosaKode.toUpperCase();

  return (
    <div className="flex flex-col gap-4">
      {ranap ? (
        <Bagian
          id={`${b}-kelas`}
          ikon={BedDouble}
          judul="Kelas rawat"
          ket={`Hak kelas peserta: ${sep.klsRawatHak ? KLS_HAK_LABEL[sep.klsRawatHak] ?? sep.klsRawatHak : "—"}`}
          nada="emerald"
          aksi={<Diubah ya={ubah("naikKelas", "klsRawatNaik", "pembiayaan", "penanggungJawab")} />}
        >
          <BarisSakelar
            id={`${b}-naikKelas`}
            label="Naik kelas atas permintaan pasien"
            ket="Selisih biaya kelas yang lebih tinggi tidak ditanggung BPJS Kesehatan."
            checked={form.naikKelas}
            onChange={(v) => set("naikKelas", v)}
          />
          {form.naikKelas && (
            <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset">
              <PilihanRadio
                id={`${b}-klsRawatNaik`}
                label="Naik ke kelas"
                opsi={KLS_NAIK_OPTS}
                value={form.klsRawatNaik}
                onChange={(v) => set("klsRawatNaik", v)}
                wajib
                galat={galat.klsRawatNaik}
              />
              <PilihanRadio
                id={`${b}-pembiayaan`}
                label="Selisih biaya ditanggung oleh"
                opsi={PEMBIAYAAN_OPTS}
                value={form.pembiayaan}
                onChange={(v) => set("pembiayaan", v)}
                varian="ikon"
                wajib
                galat={galat.pembiayaan}
              />
              {form.pembiayaan && form.pembiayaan !== "1" && (
                <Medan id={`${b}-penanggungJawab`} label="Nama penanggung jawab biaya" wajib galat={galat.penanggungJawab} className="sm:max-w-sm">
                  {(desc, salah) => (
                    <Input
                      id={`${b}-penanggungJawab`}
                      value={form.penanggungJawab}
                      onChange={(e) => set("penanggungJawab", e.target.value)}
                      placeholder={form.pembiayaan === "2" ? "Nama perusahaan" : "Nama asuransi"}
                      maxLength={100}
                      autoComplete="off"
                      aria-invalid={salah}
                      aria-describedby={desc}
                      className={MEDAN_INPUT}
                    />
                  )}
                </Medan>
              )}
            </div>
          )}
        </Bagian>
      ) : (
        <Bagian
          id={`${b}-layanan`}
          ikon={Stethoscope}
          judul="Layanan rawat jalan"
          ket={`Poli tujuan: ${sep.poliTujuan || "—"} (diubah lewat pendaftaran ulang)`}
          nada="emerald"
          aksi={<Diubah ya={ubah("dpjpLayan", "poliEksekutif")} />}
        >
          <Medan id={`${b}-dpjpLayan`} label="DPJP pelayanan" wajib galat={galat.dpjpLayan} hint="Kode DPJP BPJS dari Mapping Hub › DPJP BPJS.">
            {(desc, salah) => (
              <PilihDpjp
                id={`${b}-dpjpLayan`}
                value={form.dpjpLayan}
                onChange={(v) => set("dpjpLayan", v)}
                daftar={dpjp}
                galatMuat={dpjpGalat}
                invalid={salah}
                describedBy={desc}
              />
            )}
          </Medan>
          <BarisSakelar
            id={`${b}-poliEksekutif`}
            label="Poli eksekutif"
            ket="Pelayanan di poli eksekutif — selisih tarif tidak ditanggung BPJS Kesehatan."
            checked={form.poliEksekutif}
            onChange={(v) => set("poliEksekutif", v)}
          />
        </Bagian>
      )}

      <Bagian id={`${b}-dx`} ikon={ClipboardPlus} judul="Diagnosa awal" aksi={<Diubah ya={ubah("diagAwal")} />}>
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={`${b}-diagAwal`} className="text-[11px] font-medium text-slate-600">
            Diagnosa awal (ICD-10)
            <span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>
          </label>
          <PilihDiagnosa
            id={`${b}-diagAwal`}
            value={form.diagAwal}
            onChange={(v) => set("diagAwal", v)}
            saran={saran}
            invalid={!!galat.diagAwal}
            describedBy={galat.diagAwal ? `${b}-diagAwal-galat` : undefined}
          />
          {galat.diagAwal && (
            <p id={`${b}-diagAwal-galat`} className="text-[11px] text-rose-700">{galat.diagAwal}</p>
          )}
        </div>
        {bedaRujukan && (
          <Catatan nada="sky">
            Berbeda dari diagnosa rujukan <span className="font-semibold tabular-nums">{rujukan?.diagnosaKode}</span>. Bila rujukan yang
            keliru, perbaiki di tab Surat Rujukan agar keduanya tetap selaras.
          </Catatan>
        )}
      </Bagian>

      <Bagian id={`${b}-kontak`} ikon={Phone} judul="Kontak & catatan" aksi={<Diubah ya={ubah("noTelp", "catatan")} />}>
        <Medan id={`${b}-noTelp`} label="No. telepon peserta" wajib galat={galat.noTelp} hint="Nomor yang bisa dihubungi BPJS, mis. 081234567890." className="sm:max-w-xs">
          {(desc, salah) => (
            <Input
              id={`${b}-noTelp`}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={form.noTelp}
              onChange={(e) => set("noTelp", e.target.value)}
              maxLength={20}
              aria-invalid={salah}
              aria-describedby={desc}
              className={cn(MEDAN_INPUT, "tabular-nums")}
            />
          )}
        </Medan>
        <Medan
          id={`${b}-catatan`}
          label="Catatan SEP"
          galat={galat.catatan}
          hint={
            <span className={cn("tabular-nums", form.catatan.length > MAKS_CATATAN - 20 && "font-medium text-amber-800")}>
              {form.catatan.length}/{MAKS_CATATAN} karakter
            </span>
          }
        >
          {(desc, salah) => (
            <Textarea
              id={`${b}-catatan`}
              value={form.catatan}
              onChange={(e) => set("catatan", e.target.value)}
              maxLength={MAKS_CATATAN}
              placeholder="Opsional — tercetak pada lembar SEP"
              aria-invalid={salah}
              aria-describedby={desc}
              className="min-h-16 rounded-lg border-0 bg-slate-100 text-base shadow-none focus-visible:bg-white focus-visible:ring-ring/40 md:text-sm"
            />
          )}
        </Medan>
      </Bagian>

      <Bagian id={`${b}-lain`} ikon={ShieldPlus} judul="Penjaminan lain" aksi={<Diubah ya={ubah("cob", "katarak")} />}>
        <BarisSakelar
          id={`${b}-cob`}
          label="Peserta punya asuransi lain (COB)"
          ket="Koordinasi manfaat dengan asuransi kesehatan tambahan."
          checked={form.cob}
          onChange={(v) => set("cob", v)}
        />
        <BarisSakelar
          id={`${b}-katarak`}
          label="Kasus katarak"
          ket="Tandai bila pelayanan untuk operasi katarak."
          checked={form.katarak}
          onChange={(v) => set("katarak", v)}
        />
      </Bagian>
    </div>
  );
}
