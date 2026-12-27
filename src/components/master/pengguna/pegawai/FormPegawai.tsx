import type { ReactNode } from "react";
import { WandSparkles } from "lucide-react";
import { Bagian, MEDAN_INPUT } from "@/components/registration/pasien-baru/pasienBaruShared";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan, type AtributMedan } from "@/components/shared/Medan";
import { PilihanBanyak } from "@/components/shared/PilihanBanyak";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { infoDariNik } from "@/lib/pasien/nik";
import { keTeksTanggal } from "@/lib/pasien/tanggalLahir";
import type { IsianPegawai } from "@/lib/pengguna/isianPegawai";
import { AGAMA, PROFESI, SPESIALISTIK, wajibSpesialistik } from "@/lib/pengguna/opsiPegawai";
import { UNIT_KERJA } from "@/lib/pengguna/unitKerja";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import { StatusPegawai, type JenisKelamin } from "@/lib/schemas/pegawai";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";

const DUA_KOLOM = "grid gap-3 @lg:grid-cols-2";
const BELUM = "belum";

const JENIS_KELAMIN: { nilai: JenisKelamin; label: string }[] = [
  { nilai: "L", label: "Laki-laki" },
  { nilai: "P", label: "Perempuan" },
];
const STATUS = StatusPegawai.options.map((nilai) => ({ nilai, label: nilai }));

const dengan = (daftar: readonly string[], nilai: readonly string[]): string[] => [...new Set([...daftar, ...nilai])].filter(Boolean);

type MedanTeks = { [K in keyof IsianPegawai]: IsianPegawai[K] extends string ? K : never }[keyof IsianPegawai];

function PilihSatu({ atribut, opsi, nilai, onUbah, placeholder, bolehKosong = false }: {
  atribut: AtributMedan;
  opsi: readonly string[];
  nilai: string;
  onUbah: (nilai: string) => void;
  placeholder: string;
  bolehKosong?: boolean;
}) {
  return (
    <Select value={nilai} onValueChange={(v) => onUbah(v === BELUM ? "" : v)}>
      <SelectTrigger {...atribut} className={cn(MEDAN_INPUT, "w-full")}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent data-accent="emerald" position="popper" className="max-h-72">
        {bolehKosong && nilai && (
          <SelectItem value={BELUM} className="text-xs text-muted-foreground">
            Kosongkan
          </SelectItem>
        )}
        {dengan(opsi, [nilai]).map((pilihan) => (
          <SelectItem key={pilihan} value={pilihan} className="text-xs">
            {pilihan}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SaranNik({ isian, ubah }: { isian: IsianPegawai; ubah: (patch: Partial<IsianPegawai>) => void }) {
  const saran = infoDariNik(isian.nik);
  if (!saran) return null;
  const tanggalLahir = keTeksTanggal(saran.tanggalLahir);
  if (isian.tanggalLahir === tanggalLahir && isian.jenisKelamin === saran.gender) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] text-emerald-950">
      <WandSparkles aria-hidden="true" className="size-3.5 text-emerald-700" />
      <span className="min-w-0 flex-1 tabular-nums">
        Menurut NIK: lahir {tanggalLahir}, {saran.gender === "P" ? "perempuan" : "laki-laki"}
      </span>
      <Button
        type="button"
        variant="secondary"
        size="xs"
        onClick={() => ubah({ tanggalLahir, jenisKelamin: saran.gender })}
        className={cn(SENTUH, "bg-white text-emerald-800")}
      >
        Isi dari NIK
      </Button>
    </div>
  );
}

export function FormPegawai({ id, isian, galat, ubah, nikTersimpan }: {
  id: string;
  isian: IsianPegawai;
  galat: GalatIsian;
  ubah: (patch: Partial<IsianPegawai>) => void;
  nikTersimpan?: string | null;
}) {
  const wadah = (medan: keyof IsianPegawai, children: ReactNode, className?: string) => (
    <div data-medan={kunciMedan(id, medan)} className={cn("min-w-0", className)}>
      {children}
    </div>
  );

  const teks = (medan: MedanTeks, label: string, { ket, className, ...input }: { ket?: string } & React.ComponentProps<"input"> = {}) =>
    wadah(
      medan,
      <Medan id={`${id}-${medan}`} label={label} galat={galat[medan]} ket={ket}>
        {(atribut) => (
          <Input {...atribut} autoComplete="off" {...input} value={isian[medan]} onChange={(e) => ubah({ [medan]: e.target.value })} className={MEDAN_INPUT} />
        )}
      </Medan>,
      className,
    );

  const pilih = (medan: MedanTeks, label: string, opsi: readonly string[], { ket, bolehKosong }: { ket?: string; bolehKosong?: boolean } = {}) =>
    wadah(
      medan,
      <Medan id={`${id}-${medan}`} label={label} galat={galat[medan]} ket={ket}>
        {(atribut) => (
          <PilihSatu atribut={atribut} opsi={opsi} nilai={isian[medan]} onUbah={(v) => ubah({ [medan]: v })} placeholder="Pilih" bolehKosong={bolehKosong} />
        )}
      </Medan>,
    );

  return (
    <div className="flex flex-col gap-3">
      <Bagian judul="Identitas" ket="Isian bertanda * wajib">
        <div className={DUA_KOLOM}>
          {nikTersimpan === undefined ? (
            wadah(
              "nik",
              <Medan id={`${id}-nik`} label="NIK *" galat={galat.nik} ket={`${isian.nik.length} dari 16 angka`}>
                {(atribut) => (
                  <Input
                    {...atribut}
                    value={isian.nik}
                    onChange={(e) => ubah({ nik: e.target.value.replace(/\D/g, "").slice(0, 16) })}
                    inputMode="numeric"
                    autoComplete="off"
                    className={cn(MEDAN_INPUT, "tabular-nums")}
                  />
                )}
              </Medan>,
            )
          ) : (
            <div className="flex flex-col gap-1.5 text-xs">
              <span className="font-medium">NIK</span>
              <span className="flex h-9 items-center text-sm text-muted-foreground tabular-nums">{nikTersimpan ?? "Belum tercatat"}</span>
              <span className="text-[11px] text-muted-foreground">NIK tidak bisa diubah dari sini</span>
            </div>
          )}
          {teks("nip", "NIP *", { ket: "Nomor induk pegawai di rumah sakit ini" })}
        </div>
        <SaranNik isian={isian} ubah={ubah} />
        {teks("namaLengkap", "Nama lengkap tanpa gelar *", { autoCapitalize: "words" })}
        <div className={DUA_KOLOM}>
          {teks("gelarDepan", "Gelar depan", { placeholder: "dr. atau Ns." })}
          {teks("gelarBelakang", "Gelar belakang", { placeholder: "Sp.PD atau S.Kep" })}
        </div>
        <div className={DUA_KOLOM}>
          {wadah(
            "jenisKelamin",
            <PilihanIsian
              judul="Jenis kelamin *"
              opsi={JENIS_KELAMIN}
              nilai={isian.jenisKelamin}
              onUbah={(jenisKelamin) => ubah({ jenisKelamin })}
              galat={galat.jenisKelamin}
            />,
          )}
          {pilih("agama", "Agama", AGAMA, { bolehKosong: true })}
          {teks("tempatLahir", "Tempat lahir")}
          {teks("tanggalLahir", "Tanggal lahir", { placeholder: "12/03/1990", inputMode: "numeric", ket: "Hari, bulan, lalu tahun" })}
        </div>
      </Bagian>

      <Bagian judul="Pekerjaan">
        <div className={DUA_KOLOM}>
          {pilih("profesi", "Profesi *", PROFESI)}
          {wajibSpesialistik(isian.profesi) && pilih("spesialistik", "Bidang spesialis *", SPESIALISTIK)}
        </div>
        {wadah(
          "statusPegawai",
          <PilihanIsian
            judul="Status pegawai *"
            opsi={STATUS}
            nilai={isian.statusPegawai}
            onUbah={(statusPegawai) => ubah({ statusPegawai })}
            galat={galat.statusPegawai}
            kolom="grid-cols-2 @lg:grid-cols-5"
          />,
        )}
        {wadah(
          "unitKerja",
          <PilihanBanyak
            judul="Unit kerja"
            opsi={dengan(UNIT_KERJA, isian.unitKerja).map((unit) => ({ nilai: unit, label: unit }))}
            nilai={isian.unitKerja}
            onUbah={(unitKerja) => ubah({ unitKerja })}
            galat={galat.unitKerja}
            ket="Dokter dan perawat hanya bisa membuka rekam medis di unit kerjanya."
            kolom="grid-cols-2 @lg:grid-cols-5"
          />,
        )}
      </Bagian>

      <Bagian judul="Kontak">
        <div className={DUA_KOLOM}>
          {teks("noHp", "Nomor HP", { type: "tel", inputMode: "tel", placeholder: "0812…" })}
          {teks("email", "Email", { type: "email", inputMode: "email", autoCapitalize: "none", spellCheck: false })}
        </div>
        {wadah(
          "alamat",
          <Medan id={`${id}-alamat`} label="Alamat" galat={galat.alamat}>
            {(atribut) => (
              <Textarea
                {...atribut}
                value={isian.alamat}
                onChange={(e) => ubah({ alamat: e.target.value })}
                rows={2}
                className={cn(MEDAN_INPUT, "h-auto min-h-16 py-2")}
              />
            )}
          </Medan>,
        )}
      </Bagian>
    </div>
  );
}
