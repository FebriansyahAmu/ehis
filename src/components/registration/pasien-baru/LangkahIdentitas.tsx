"use client";

// Langkah 1 (Identitas) & 2 (Data sosial) Pendaftaran Pasien Baru.
// • Nomor identitas DIDAHULUKAN: NIK 16 digit langsung dicek ke server (cari persis) — bila sudah
//   terdaftar, tampil nama + No. RM + tautan dasbor sebelum petugas mengisi semuanya (cegah RM ganda;
//   server tetap dedup saat simpan). NIK juga menyiratkan tanggal lahir & jenis kelamin → tombol
//   "Isi dari NIK" (saran, dikonfirmasi petugas — tidak mengisi diam-diam).
// • Semua pilihan = radio terlihat (chip/kartu); tanggal lahir diketik.

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Fingerprint, Globe, Info, Mars, ScanFace, UserX, Venus, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { searchPatients, type PatientDTO } from "@/lib/api/patients";
import { cn } from "@/lib/ui/utils";
import { Bagian, InputTanggalLahir, MEDAN_INPUT, Medan, PilihanRadio, type Ch } from "./pasienBaruShared";
import {
  AGAMA_OPT,
  GOL_DARAH,
  PENDIDIKAN,
  STATUS_NIKAH,
  anonName,
  formatUmur,
  infoDariNik,
  isAnonName,
  keTeksTanggal,
  type FormState,
  type IdentitasMode,
  type Medan as NamaMedan,
} from "./pasienBaruTypes";

export interface PropsLangkah {
  d: FormState;
  ch: Ch;
  galat: (m: NamaMedan) => string | undefined;
  idm: (m: NamaMedan) => string;
}

const MODE = [
  { value: "WNI", label: "WNI", ket: "Punya NIK / KTP", ikon: Fingerprint },
  { value: "WNA", label: "WNA", ket: "Identitas paspor", ikon: Globe },
  { value: "Anonim", label: "Tak dikenal", ket: "Darurat — identitas belum diketahui", ikon: UserX },
] as const;

const GENDER = [
  { value: "L", label: "Laki-laki", ikon: Mars },
  { value: "P", label: "Perempuan", ikon: Venus },
] as const;

type CekNik = { nik: string; status: "cek" | "baru" | "ada" | "galat"; pasien?: PatientDTO };

/** Cek NIK 16 digit ke server (cari persis) — hasil hanya berlaku untuk NIK yang sama. */
function useCekNik(nik: string, aktif: boolean): CekNik | null {
  const [hasil, setHasil] = useState<CekNik | null>(null);
  useEffect(() => {
    if (!aktif || !/^\d{16}$/.test(nik)) return;
    const ac = new AbortController();
    const t = window.setTimeout(() => {
      setHasil({ nik, status: "cek" });
      searchPatients({ q: nik, by: "nik", limit: 1 }, ac.signal)
        .then(({ items }) => !ac.signal.aborted && setHasil({ nik, status: items[0] ? "ada" : "baru", pasien: items[0] }))
        .catch(() => !ac.signal.aborted && setHasil({ nik, status: "galat" }));
    }, 250);
    return () => {
      window.clearTimeout(t);
      ac.abort();
    };
  }, [nik, aktif]);
  return hasil && hasil.nik === nik && aktif ? hasil : null;
}

export function LangkahIdentitas({ d, ch, galat, idm }: PropsLangkah) {
  const anon = d.identitas === "Anonim";
  const wna = d.identitas === "WNA";
  const cek = useCekNik(d.nik, d.identitas === "WNI");
  const saran = d.identitas === "WNI" ? infoDariNik(d.nik) : null;
  const saranBeda = saran && (saran.tanggalLahir !== d.tanggalLahir || saran.gender !== d.gender);

  function pilihMode(m: IdentitasMode) {
    ch("identitas", m);
    if (m === "WNI") {
      ch("noPaspor", "");
      ch("kewarganegaraan", "WNI");
    } else if (m === "WNA") {
      ch("nik", "");
      ch("noKK", "");
      if (d.kewarganegaraan === "WNI" || d.kewarganegaraan === "Tidak Diketahui") ch("kewarganegaraan", "");
    } else {
      ch("nik", "");
      ch("noKK", "");
      ch("noPaspor", "");
      ch("kewarganegaraan", "Tidak Diketahui");
      if (!d.namaLengkap.trim() || isAnonName(d.namaLengkap)) ch("namaLengkap", anonName(d.gender));
    }
  }
  function pilihGender(v: string) {
    ch("gender", v);
    if (anon && isAnonName(d.namaLengkap)) ch("namaLengkap", d.namaLengkap.replace(/^(TN|NY)\. ANONYM/i, v === "P" ? "NY. ANONYM" : "TN. ANONYM"));
  }

  const namaTampil = [d.gelarDepan.trim(), d.namaLengkap.trim()].filter(Boolean).join(" ") + (d.gelarBelakang.trim() ? `, ${d.gelarBelakang.trim()}` : "");

  return (
    <div className="flex flex-col gap-3">
      <Bagian judul="Jenis pendaftaran" ket="Menentukan nomor identitas yang wajib diisi">
        <PilihanRadio
          id={idm("identitas")}
          label="Pasien terdaftar sebagai"
          opsi={MODE}
          value={d.identitas}
          onChange={(v) => pilihMode(v as IdentitasMode)}
          varian="kartu"
          kolom="sm:grid-cols-3"
          nada={anon ? "amber" : "emerald"}
        />
        {anon && (
          <p role="note" className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[11.5px]/relaxed text-amber-950">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
            <span>
              <strong className="font-semibold">Pelayanan gawat darurat tidak boleh ditunda.</strong> Nama sementara dibuat otomatis; NIK,
              alamat, dan kontak boleh kosong. Lengkapi atau gabungkan data saat identitas diketahui.
            </span>
          </p>
        )}
      </Bagian>

      {!anon && (
        <Bagian judul="Nomor identitas" ket={wna ? "Sesuai paspor yang berlaku" : "Sesuai KTP / Kartu Keluarga — NIK langsung dicek agar tidak terdaftar ganda"}>
          {wna ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Medan id={idm("noPaspor")} label="No. paspor" wajib galat={galat("noPaspor")}>
                {(desc, salah) => (
                  <Input
                    id={idm("noPaspor")}
                    value={d.noPaspor}
                    onChange={(e) => ch("noPaspor", e.target.value.toUpperCase())}
                    maxLength={20}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    aria-invalid={salah}
                    aria-describedby={desc}
                    className={cn(MEDAN_INPUT, "tabular-nums uppercase")}
                  />
                )}
              </Medan>
              <Medan id={idm("kewarganegaraan")} label="Negara asal" wajib galat={galat("kewarganegaraan")}>
                {(desc, salah) => (
                  <Input
                    id={idm("kewarganegaraan")}
                    value={d.kewarganegaraan}
                    onChange={(e) => ch("kewarganegaraan", e.target.value)}
                    placeholder="mis. Malaysia"
                    maxLength={60}
                    autoComplete="off"
                    aria-invalid={salah}
                    aria-describedby={desc}
                    className={MEDAN_INPUT}
                  />
                )}
              </Medan>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Medan
                  id={idm("nik")}
                  label="NIK"
                  wajib
                  galat={galat("nik")}
                  hint={
                    <span role="status" className="flex items-center gap-1.5 tabular-nums">
                      {cek?.status === "cek" ? (
                        <>
                          <Spinner aria-hidden="true" className="size-3" /> Memeriksa NIK…
                        </>
                      ) : cek?.status === "baru" ? (
                        <span className="text-emerald-800">NIK belum terdaftar — lanjutkan pendaftaran</span>
                      ) : cek?.status === "galat" ? (
                        "NIK belum bisa dicek — server tetap mencegah data ganda saat disimpan"
                      ) : (
                        `${d.nik.length}/16 digit`
                      )}
                    </span>
                  }
                >
                  {(desc, salah) => (
                    <Input
                      id={idm("nik")}
                      value={d.nik}
                      onChange={(e) => ch("nik", e.target.value.replace(/\D/g, "").slice(0, 16))}
                      inputMode="numeric"
                      maxLength={16}
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      aria-invalid={salah}
                      aria-describedby={desc}
                      className={cn(MEDAN_INPUT, "tracking-wide tabular-nums")}
                    />
                  )}
                </Medan>
                <Medan id={idm("noKK")} label="No. Kartu Keluarga" hint="Opsional · 16 digit" galat={galat("noKK")}>
                  {(desc, salah) => (
                    <Input
                      id={idm("noKK")}
                      value={d.noKK}
                      onChange={(e) => ch("noKK", e.target.value.replace(/\D/g, "").slice(0, 16))}
                      inputMode="numeric"
                      maxLength={16}
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={salah}
                      aria-describedby={desc}
                      className={cn(MEDAN_INPUT, "tracking-wide tabular-nums")}
                    />
                  )}
                </Medan>
              </div>

              {cek?.status === "ada" && cek.pasien && (
                <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
                  <p className="min-w-0 flex-1 basis-56">
                    <span className="font-semibold">NIK ini sudah terdaftar</span> atas nama {cek.pasien.nama} ·{" "}
                    <span className="tabular-nums">RM {cek.pasien.noRm}</span>. Gunakan data yang ada — menyimpan form ini tidak akan membuat RM baru.
                  </p>
                  <Button asChild variant="secondary" size="xs" className="bg-white">
                    <Link href={`/ehis-registration/pasien/${cek.pasien.id}`}>
                      Buka pasien
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              )}

              {saran && saranBeda && cek?.status !== "ada" && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
                  <WandSparkles aria-hidden="true" className="size-3.5 text-emerald-700" />
                  <span className="min-w-0 flex-1 tabular-nums">
                    NIK menyiratkan lahir {keTeksTanggal(saran.tanggalLahir)} ({formatUmur(saran.tanggalLahir)}) · {saran.gender === "P" ? "perempuan" : "laki-laki"}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      ch("tanggalLahir", saran.tanggalLahir);
                      pilihGender(saran.gender);
                    }}
                    className="text-emerald-800 hover:bg-emerald-50"
                  >
                    Isi dari NIK
                  </Button>
                </div>
              )}
            </>
          )}
        </Bagian>
      )}

      <Bagian judul="Nama" ket={anon ? "Nama sementara — boleh diubah" : "Sesuai KTP / akta lahir — ditulis huruf kapital"}>
        <div className={cn("grid gap-3", !anon && "sm:grid-cols-[minmax(0,0.9fr)_minmax(0,2.4fr)_minmax(0,1fr)]")}>
          {!anon && (
            <Medan id={idm("gelarDepan")} label="Gelar depan">
              {(desc) => (
                <Input id={idm("gelarDepan")} value={d.gelarDepan} onChange={(e) => ch("gelarDepan", e.target.value)} placeholder="dr. / H." maxLength={30} autoComplete="off" aria-describedby={desc} className={MEDAN_INPUT} />
              )}
            </Medan>
          )}
          <Medan id={idm("namaLengkap")} label="Nama lengkap" wajib galat={galat("namaLengkap")}>
            {(desc, salah) => (
              <Input
                id={idm("namaLengkap")}
                value={d.namaLengkap}
                onChange={(e) => ch("namaLengkap", e.target.value.toUpperCase())}
                maxLength={120}
                autoComplete="off"
                autoCapitalize="characters"
                aria-invalid={salah}
                aria-describedby={desc}
                className={cn(MEDAN_INPUT, "uppercase placeholder:normal-case")}
              />
            )}
          </Medan>
          {!anon && (
            <Medan id={idm("gelarBelakang")} label="Gelar belakang">
              {(desc) => (
                <Input id={idm("gelarBelakang")} value={d.gelarBelakang} onChange={(e) => ch("gelarBelakang", e.target.value)} placeholder="S.Kom" maxLength={40} autoComplete="off" aria-describedby={desc} className={MEDAN_INPUT} />
              )}
            </Medan>
          )}
        </div>
        {!anon && (d.gelarDepan.trim() || d.gelarBelakang.trim()) && d.namaLengkap.trim() && (
          <p className="text-[11px] text-muted-foreground">
            Tampil sebagai <span className="font-medium text-foreground">{namaTampil}</span>
          </p>
        )}
        {!anon && (
          <Medan id={idm("namaIbu")} label="Nama ibu kandung" hint="Penanda identitas kedua (SKP 1) — dipakai saat verifikasi BPJS / Dukcapil">
            {(desc) => (
              <Input
                id={idm("namaIbu")}
                value={d.namaIbu}
                onChange={(e) => ch("namaIbu", e.target.value.toUpperCase())}
                maxLength={120}
                autoComplete="off"
                aria-describedby={desc}
                className={cn(MEDAN_INPUT, "uppercase")}
              />
            )}
          </Medan>
        )}
      </Bagian>

      <Bagian judul="Kelahiran & jenis kelamin">
        {anon ? (
          <Medan id={idm("perkiraanUmur")} label="Perkiraan umur (tahun)" wajib galat={galat("perkiraanUmur")} hint="Tanggal lahir diperkirakan 1 Januari tahun yang sesuai">
            {(desc, salah) => (
              <Input
                id={idm("perkiraanUmur")}
                value={d.perkiraanUmur}
                onChange={(e) => ch("perkiraanUmur", e.target.value.replace(/\D/g, "").slice(0, 3))}
                inputMode="numeric"
                maxLength={3}
                placeholder="mis. 40"
                autoComplete="off"
                aria-invalid={salah}
                aria-describedby={desc}
                className={cn(MEDAN_INPUT, "w-32 tabular-nums")}
              />
            )}
          </Medan>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Medan id={idm("tempatLahir")} label="Tempat lahir" wajib galat={galat("tempatLahir")}>
              {(desc, salah) => (
                <Input
                  id={idm("tempatLahir")}
                  value={d.tempatLahir}
                  onChange={(e) => ch("tempatLahir", e.target.value)}
                  placeholder="Kota / kabupaten"
                  maxLength={80}
                  autoComplete="off"
                  aria-invalid={salah}
                  aria-describedby={desc}
                  className={MEDAN_INPUT}
                />
              )}
            </Medan>
            <InputTanggalLahir id={idm("tanggalLahir")} value={d.tanggalLahir} onChange={(v) => ch("tanggalLahir", v)} galat={galat("tanggalLahir")} />
          </div>
        )}
        <PilihanRadio
          id={idm("gender")}
          label={anon ? "Jenis kelamin (perkiraan dari fisik)" : "Jenis kelamin"}
          opsi={GENDER}
          value={d.gender}
          onChange={pilihGender}
          wajib
          galat={galat("gender")}
          varian="kartu"
          kolom="grid-cols-2"
        />
      </Bagian>
    </div>
  );
}

export function LangkahSosial({ d, ch, galat, idm }: PropsLangkah) {
  const anon = d.identitas === "Anonim";
  return (
    <div className="flex flex-col gap-3">
      <Bagian judul="Golongan darah" ket="Opsional — isi bila pasien mengetahuinya atau ada hasil lab">
        <PilihanRadio id={idm("golonganDarah")} label="Golongan darah & rhesus" opsi={GOL_DARAH} value={d.golonganDarah} onChange={(v) => ch("golonganDarah", v)} bolehKosong />
      </Bagian>

      {anon ? (
        <Bagian judul="Ciri fisik & keterangan" ket="Untuk identifikasi dan keperluan medikolegal">
          <Medan id={idm("catatanIdentitas")} label="Ciri-ciri / keterangan identitas" hint="Pengantar & lokasi kejadian dicatat lebih lanjut di rekam IGD">
            {(desc) => (
              <Textarea
                id={idm("catatanIdentitas")}
                value={d.catatanIdentitas}
                onChange={(e) => ch("catatanIdentitas", e.target.value)}
                placeholder="mis. tinggi ±170 cm, tato lengan kanan, kemeja biru, dibawa warga dari Jl. …"
                rows={3}
                maxLength={500}
                aria-describedby={desc}
                className={cn(MEDAN_INPUT, "h-auto min-h-20 py-2")}
              />
            )}
          </Medan>
        </Bagian>
      ) : (
        <>
          <Bagian judul="Status & keyakinan">
            <PilihanRadio id={idm("statusPerkawinan")} label="Status perkawinan" opsi={STATUS_NIKAH} value={d.statusPerkawinan} onChange={(v) => ch("statusPerkawinan", v)} wajib galat={galat("statusPerkawinan")} />
            <PilihanRadio id={idm("agama")} label="Agama" opsi={AGAMA_OPT} value={d.agama} onChange={(v) => ch("agama", v)} wajib galat={galat("agama")} />
          </Bagian>
          <Bagian judul="Pendidikan & pekerjaan" ket="Opsional">
            <PilihanRadio id={idm("pendidikan")} label="Pendidikan terakhir" opsi={PENDIDIKAN} value={d.pendidikan} onChange={(v) => ch("pendidikan", v)} bolehKosong />
            <div className="grid gap-3 sm:grid-cols-2">
              <Medan id={idm("pekerjaan")} label="Pekerjaan">
                {(desc) => (
                  <Input id={idm("pekerjaan")} value={d.pekerjaan} onChange={(e) => ch("pekerjaan", e.target.value)} placeholder="mis. Wiraswasta" maxLength={80} autoComplete="off" aria-describedby={desc} className={MEDAN_INPUT} />
                )}
              </Medan>
              <Medan id={idm("suku")} label="Suku bangsa">
                {(desc) => (
                  <Input id={idm("suku")} value={d.suku} onChange={(e) => ch("suku", e.target.value)} placeholder="mis. Jawa" maxLength={60} autoComplete="off" aria-describedby={desc} className={MEDAN_INPUT} />
                )}
              </Medan>
            </div>
          </Bagian>
        </>
      )}

      {anon && (
        <p className="flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
          <ScanFace aria-hidden="true" className="size-3.5" />
          Status perkawinan, agama, dan pendidikan dilengkapi setelah identitas diketahui.
        </p>
      )}
    </div>
  );
}
