"use client";

// Form tambah / ubah rekanan — isi panel kanan (Sheet), bukan modal bertumpuk.
// • Jenis = kartu radio (bukan dropdown); waktu kirim = InputAngka −/+ dengan pintasan 1/2/3/7/14 hari
//   (bukan type=number); telepon/email memakai keyboard ponsel yang sesuai (inputMode).
// • Validasi mencerminkan server; galat tampil setelah mencoba menyimpan lalu ikut berubah saat
//   diketik; fokus ke isian salah pertama. Galat server per isian (nama kembar 409, Zod 400) dipasang
//   di isiannya. `aria-invalid="false"` sampai galat tampil (bukan kosong — Firefox/Safari
//   mengumumkan isian wajib kosong sebagai tidak valid sejak awal); `aria-describedby` memuat galat
//   hanya selama galat tampil.
// • Ubah = PATCH hanya isian yang berubah; tanpa perubahan → kembali ke detail tanpa request.
// • Perubahan isian dilaporkan ke panel (onKotor) dari handler, untuk konfirmasi saat menutup.
// Komponen shadcn: Input · Textarea · RadioGroup · Label · Button · Sheet (footer) · Spinner.

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SheetFooter } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { createVendor, updateVendor, type VendorDTO } from "@/lib/api/inventory/vendor";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { InputAngka, MEDAN_INPUT } from "../barang/InputAngka";
import { fokusKe, radioPertama } from "../pengiriman/formShared";
import {
  ISIAN_KOSONG,
  JENIS,
  MAKS_ALAMAT,
  URUTAN_JENIS,
  URUTAN_MEDAN,
  keInputBaru,
  keIsian,
  patchDari,
  periksaIsian,
  samaIsian,
  type GalatIsian,
  type IsianRekanan,
  type JenisRekanan,
  type MedanRekanan,
} from "./rekananShared";

const RADIO = "mt-0.5 bg-white text-emerald-600 data-[state=checked]:border-emerald-600 [&_svg]:fill-emerald-600";
const PINTASAN_HARI = [1, 2, 3, 7, 14] as const;
/** Nama medan di server (path galat Zod) → medan form. */
const MEDAN_SERVER: Record<string, MedanRekanan> = {
  nama: "nama",
  jenis: "jenis",
  izinPbf: "izinPbf",
  kontakNama: "kontakNama",
  telp: "telp",
  email: "email",
  alamat: "alamat",
  leadTimeHari: "waktuKirim",
};

const gabung = (...ids: (string | false | null | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

export default function FormRekanan({
  awal,
  onKotor,
  onBatal,
  onTersimpan,
}: {
  /** null = rekanan baru. */
  awal: VendorDTO | null;
  onKotor: (kotor: boolean) => void;
  onBatal: () => void;
  /** `berubah` false = tidak ada isian yang berubah (tanpa request). */
  onTersimpan: (v: VendorDTO, berubah: boolean) => void;
}) {
  const id = useId();
  const [isianAwal] = useState<IsianRekanan>(() => (awal ? keIsian(awal) : ISIAN_KOSONG));
  const [isian, setIsian] = useState<IsianRekanan>(isianAwal);
  const [coba, setCoba] = useState(false);
  const [galatServer, setGalatServer] = useState<GalatIsian>({});
  const [sibuk, setSibuk] = useState(false);

  const galatLokal = periksaIsian(isian);
  const galat = (k: MedanRekanan) => galatServer[k] ?? (coba ? galatLokal[k] : undefined);
  const idMedan = (k: MedanRekanan) => `${id}-${k}`;
  const idGalat = (k: MedanRekanan) => `${id}-${k}-galat`;

  const ubah = <K extends MedanRekanan>(k: K, v: IsianRekanan[K]) => {
    const berikut = { ...isian, [k]: v };
    setIsian(berikut);
    if (galatServer[k]) {
      setGalatServer((g) => {
        const salin = { ...g };
        delete salin[k];
        return salin;
      });
    }
    onKotor(!samaIsian(berikut, isianAwal));
  };

  const fokusMedan = (k: MedanRekanan) => fokusKe(() => (k === "jenis" ? radioPertama(idMedan("jenis")) : document.getElementById(idMedan(k))));

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setCoba(true);
    const salah = URUTAN_MEDAN.find((k) => galatLokal[k] || galatServer[k]);
    if (salah) return fokusMedan(salah);

    const patch = awal ? patchDari(awal, isian) : null;
    if (awal && patch && Object.keys(patch).length === 0) return onTersimpan(awal, false);

    setSibuk(true);
    try {
      const v = awal && patch ? await updateVendor(awal.id, patch) : await createVendor(keInputBaru(isian));
      toast.success(awal ? "Rekanan diperbarui" : "Rekanan ditambahkan", `${v.kode} · ${v.nama}`);
      onTersimpan(v, true);
    } catch (err) {
      setSibuk(false);
      const g: GalatIsian = {};
      if (err instanceof ApiError) {
        for (const f of err.fieldErrors()) {
          const k = f.path ? MEDAN_SERVER[f.path.split(".")[0]] : undefined;
          if (k && !g[k]) g[k] = f.message;
        }
        if (err.status === 409 && /nama/i.test(err.message)) g.nama = err.message;
      }
      const pertama = URUTAN_MEDAN.find((k) => g[k]);
      if (pertama) {
        setGalatServer(g);
        fokusMedan(pertama);
      } else {
        toast.error("Gagal menyimpan rekanan", err instanceof ApiError ? err.message : undefined);
      }
    }
  }

  const pbf = isian.jenis === "PBF";

  return (
    <form noValidate onSubmit={simpan} aria-label={awal ? `Ubah data ${awal.nama}` : "Data rekanan baru"} className="flex min-h-0 flex-1 flex-col">
      <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
        <p className="text-[11px] text-muted-foreground">
          Isian bertanda <span aria-hidden="true">*</span>
          <span className="sr-only">bintang</span> wajib diisi.
        </p>

        <Bagian judul="Identitas">
          <Medan id={idMedan("nama")} label="Nama rekanan" wajib galat={galat("nama")} idGalat={idGalat("nama")}>
            {(desc, salah) => (
              <Input
                id={idMedan("nama")}
                value={isian.nama}
                onChange={(e) => ubah("nama", e.target.value)}
                placeholder="PT Kimia Farma Trading & Distribution"
                required
                maxLength={200}
                autoComplete="off"
                aria-invalid={salah}
                aria-describedby={desc}
                className={MEDAN_INPUT}
              />
            )}
          </Medan>

          <fieldset id={idMedan("jenis")} className="flex min-w-0 flex-col gap-1.5">
            <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">
              Jenis rekanan <span aria-hidden="true">*</span>
            </legend>
            <RadioGroup
              value={isian.jenis}
              onValueChange={(v) => ubah("jenis", v as JenisRekanan)}
              required
              aria-invalid={!!galat("jenis")}
              aria-describedby={galat("jenis") ? idGalat("jenis") : undefined}
              className="grid gap-1.5 sm:grid-cols-3"
            >
              {URUTAN_JENIS.map((j) => (
                <Label
                  key={j}
                  htmlFor={`${idMedan("jenis")}-${j}`}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 font-normal transition-colors hover:bg-slate-100",
                    "has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-emerald-200",
                  )}
                >
                  <RadioGroupItem id={`${idMedan("jenis")}-${j}`} value={j} className={RADIO} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-xs font-semibold">{JENIS[j].label}</span>
                    <span className="text-[11px]/snug text-muted-foreground">{JENIS[j].ket}</span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
            {galat("jenis") && (
              <p id={idGalat("jenis")} className="text-[11px] text-rose-700">
                {galat("jenis")}
              </p>
            )}
          </fieldset>

          <Medan
            id={idMedan("izinPbf")}
            label="No. izin PBF"
            hint={pbf ? "Disarankan diisi — bukti legalitas pemasok obat (CDOB)." : "Opsional untuk distributor alkes dan manufaktur."}
            idHint={`${id}-izinPbf-hint`}
            galat={galat("izinPbf")}
            idGalat={idGalat("izinPbf")}
          >
            {(desc, salah) => (
              <Input
                id={idMedan("izinPbf")}
                value={isian.izinPbf}
                onChange={(e) => ubah("izinPbf", e.target.value)}
                placeholder="FP.01.04/IV/0123/2024"
                maxLength={80}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={salah}
                aria-describedby={desc}
                className={cn(MEDAN_INPUT, "tabular-nums")}
              />
            )}
          </Medan>
        </Bagian>

        <Bagian judul="Kontak">
          <Medan id={idMedan("kontakNama")} label="Nama kontak (PIC)" wajib galat={galat("kontakNama")} idGalat={idGalat("kontakNama")}>
            {(desc, salah) => (
              <Input
                id={idMedan("kontakNama")}
                value={isian.kontakNama}
                onChange={(e) => ubah("kontakNama", e.target.value)}
                placeholder="Nama petugas penjualan"
                required
                maxLength={120}
                autoComplete="off"
                aria-invalid={salah}
                aria-describedby={desc}
                className={MEDAN_INPUT}
              />
            )}
          </Medan>
          <div className="grid gap-4 sm:grid-cols-2">
            <Medan id={idMedan("telp")} label="Telepon" wajib galat={galat("telp")} idGalat={idGalat("telp")}>
              {(desc, salah) => (
                <Input
                  id={idMedan("telp")}
                  type="tel"
                  inputMode="tel"
                  value={isian.telp}
                  onChange={(e) => ubah("telp", e.target.value)}
                  placeholder="0812 3456 7890"
                  required
                  maxLength={40}
                  autoComplete="off"
                  aria-invalid={salah}
                  aria-describedby={desc}
                  className={cn(MEDAN_INPUT, "tabular-nums")}
                />
              )}
            </Medan>
            <Medan id={idMedan("email")} label="Email" galat={galat("email")} idGalat={idGalat("email")}>
              {(desc, salah) => (
                <Input
                  id={idMedan("email")}
                  type="email"
                  inputMode="email"
                  value={isian.email}
                  onChange={(e) => ubah("email", e.target.value)}
                  placeholder="sales@perusahaan.co.id"
                  maxLength={120}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={salah}
                  aria-describedby={desc}
                  className={MEDAN_INPUT}
                />
              )}
            </Medan>
          </div>
          <Medan
            id={idMedan("alamat")}
            label="Alamat"
            hint={`${isian.alamat.length}/${MAKS_ALAMAT} karakter`}
            idHint={`${id}-alamat-hint`}
            galat={galat("alamat")}
            idGalat={idGalat("alamat")}
          >
            {(desc, salah) => (
              <Textarea
                id={idMedan("alamat")}
                value={isian.alamat}
                onChange={(e) => ubah("alamat", e.target.value)}
                placeholder="Jalan, kota — alamat gudang pengirim"
                rows={2}
                maxLength={MAKS_ALAMAT}
                autoComplete="off"
                aria-invalid={salah}
                aria-describedby={desc}
                className={cn(MEDAN_INPUT, "h-auto min-h-16 py-2")}
              />
            )}
          </Medan>
        </Bagian>

        <Bagian judul="Pengiriman">
          <Medan
            id={idMedan("waktuKirim")}
            label="Waktu kirim (hari)"
            hint="Perkiraan hari dari pesan sampai barang tiba — bekal menentukan titik pesan ulang. Kosongkan bila belum tahu."
            idHint={`${id}-waktuKirim-hint`}
            galat={galat("waktuKirim")}
            idGalat={idGalat("waktuKirim")}
          >
            {(desc, salah) => (
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-40">
                  <InputAngka
                    id={idMedan("waktuKirim")}
                    label="waktu kirim"
                    value={isian.waktuKirim}
                    onChange={(v) => ubah("waktuKirim", v)}
                    min={0}
                    aria-invalid={salah}
                    aria-describedby={desc}
                  />
                </div>
                <div role="group" aria-label="Pintasan waktu kirim" className="flex flex-wrap gap-1">
                  {PINTASAN_HARI.map((h) => (
                    <Button
                      key={h}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={isian.waktuKirim === String(h)}
                      onClick={() => ubah("waktuKirim", String(h))}
                      className="h-7 px-2 text-[11px] text-muted-foreground tabular-nums aria-pressed:bg-emerald-50 aria-pressed:text-emerald-800"
                    >
                      {h} hari
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </Medan>
        </Bagian>
      </div>

      <SheetFooter className="flex-row items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
        <Button type="button" variant="ghost" size="xs" onClick={() => !sibuk && onBatal()} aria-disabled={sibuk} className="mr-auto aria-disabled:opacity-60">
          Batal
        </Button>
        <Button type="submit" size="xs" aria-disabled={sibuk} className="aria-disabled:cursor-wait aria-disabled:opacity-60">
          {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : <Save aria-hidden="true" />}
          {sibuk ? "Menyimpan…" : awal ? "Simpan perubahan" : "Simpan rekanan"}
        </Button>
      </SheetFooter>
    </form>
  );
}

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xs font-semibold">{judul}</h3>
      {children}
    </section>
  );
}

function Medan({
  id,
  label,
  wajib = false,
  hint,
  idHint,
  galat,
  idGalat,
  children,
}: {
  id: string;
  label: string;
  wajib?: boolean;
  hint?: string;
  idHint?: string;
  galat?: string;
  idGalat: string;
  /** (aria-describedby, sedang salah) → kontrol isian. */
  children: (desc: string | undefined, salah: boolean) => ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-[11px] font-medium text-muted-foreground">
        {label} {wajib && <span aria-hidden="true">*</span>}
      </label>
      {children(gabung(hint && idHint, galat && idGalat), !!galat)}
      {hint && (
        <p id={idHint} className="text-[11px] text-muted-foreground">
          {hint}
        </p>
      )}
      {galat && (
        <p id={idGalat} className="text-[11px] text-rose-700">
          {galat}
        </p>
      )}
    </div>
  );
}
