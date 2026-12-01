"use client";

// Langkah "Data SEP" dialog Terbitkan SEP — dikelompokkan per bagian, adaptif per unit kunjungan:
//   Rujukan (RJ: asal · tanggal diketik · PPK; IGD/RI: catatan rujukan internal) ·
//   Kelas rawat + SPRI (RI) · Layanan (RJ & IGD: tujuan kunjungan, prosedur/penunjang, asesmen, DPJP,
//   poli eksekutif) · Surat kontrol (RJ) · Diagnosa awal · Kecelakaan · Penjaminan lain · Kontak.
// Semua pilihan = tombol/kartu/sakelar terlihat (tanpa dropdown bawaan); tanggal DIKETIK + pintasan.
// Isian yang diturunkan server (poli tujuan, PPK pelayanan, No. RM, tanggal SEP) hanya ditampilkan.

import type { ReactNode } from "react";
import { BedDouble, Car, ClipboardPlus, FileSearch, Phone, Share2, ShieldPlus, Stethoscope, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MEDAN_INPUT, Medan, PilihanRadio, SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { SkdpPick } from "@/components/registration/patient/modals/daftar-kunjungan/sep/SkdpPickerModal";
import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import { cn } from "@/lib/ui/utils";
import type { SepDraft } from "../../sep/sepTypes";
import type { IcdOption } from "../../rujukan/rujukanTypes";
import { PilihDiagnosa, type SaranDiagnosa } from "../../rujukan/PilihDiagnosa";
import { PilihDpjp } from "../../updateSep/PilihDpjp";
import { BarisSakelar } from "../../updateSep/SepIsian";
import { Bagian, Catatan, InputDiketik } from "../../kecelakaan/kecelakaanShared";
import { geserTanggal, keTeksTanggal, fmtTanggalPanjang, sekarang, uraiTanggal } from "../../kecelakaan/kecelakaanWaktu";
import { PilihSkdp } from "./PilihSkdp";
import {
  ASAL_RUJUKAN_OPTS, ASESMEN_OPTS, FLAG_PROSEDUR_OPTS, KLS_NAIK_OPTS, LAKA_OPTS, MAKS_CATATAN, PEMBIAYAAN_OPTS,
  PENUNJANG_OPTS, TUJUAN_OPTS,
  type GalatSep, type UnitSep,
} from "./terbitSepTypes";

export type SetSep = <K extends keyof SepDraft>(k: K, v: SepDraft[K]) => void;

function Galat({ id, children }: { id: string; children?: string }) {
  return children ? <p id={id} className="text-[11px] text-rose-700">{children}</p> : null;
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="text-xs font-medium text-slate-900 tabular-nums wrap-break-word">{children}</dd>
    </div>
  );
}

export function IsianSepBaru({
  b, unit, draft, set, galat, diag, onDiag, saran, dpjp, dpjpGalat, rujukanRingkas, onGantiRujukan,
  patientId, noRM, kunjunganId, onPickSkdp,
}: {
  /** Awalan id isian (fokus galat memakai `${b}-<medan>`). */
  b: string;
  unit: UnitSep;
  draft: SepDraft;
  set: SetSep;
  galat: GalatSep;
  diag: IcdOption | null;
  onDiag: (v: IcdOption | null) => void;
  saran: SaranDiagnosa[];
  dpjp: DpjpTersediaDTO[] | null;
  dpjpGalat: boolean;
  /** RJ: ringkasan rujukan dari langkah 1. */
  rujukanRingkas: { noRujukan: string; sumber: string } | null;
  onGantiRujukan?: () => void;
  patientId: string;
  noRM: string;
  kunjunganId: string;
  onPickSkdp: (p: SkdpPick | null) => void;
}) {
  const ranap = unit === "Rawat Inap";
  const rj = unit === "Rawat Jalan";
  const jalan = draft.jnsPelayanan === "2";
  const laka = draft.lakaLantas !== "0";
  const hariIni = sekarang().ymd;

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset @lg:grid-cols-4">
        <Info label="Tanggal SEP">{fmtTanggalPanjang(draft.tglSep)}</Info>
        <Info label="Jenis pelayanan">{ranap ? "Rawat inap" : unit === "IGD" ? "Rawat jalan · IGD" : "Rawat jalan"}</Info>
        <Info label="PPK pelayanan">{draft.ppkPelayanan}</Info>
        <Info label="No. RM">{draft.noMR || "—"}</Info>
      </dl>

      {rj ? (
        <Bagian id={`${b}-h-rujukan`} ikon={Share2} judul="Rujukan" nada="sky"
          aksi={onGantiRujukan && (
            <Button type="button" variant="ghost" size="xs" onClick={onGantiRujukan} className={SENTUH}>
              <Undo2 aria-hidden="true" />
              Ganti rujukan
            </Button>
          )}
        >
          {rujukanRingkas && (
            <p className="text-xs text-slate-700">
              <span className="text-muted-foreground">{rujukanRingkas.sumber} · </span>
              <span className="font-semibold tabular-nums">{rujukanRingkas.noRujukan}</span>
            </p>
          )}
          <PilihanRadio
            id={`${b}-asalRujukan`}
            label="Asal rujukan"
            opsi={ASAL_RUJUKAN_OPTS}
            value={draft.asalRujukan}
            onChange={(v) => set("asalRujukan", v as SepDraft["asalRujukan"])}
            varian="ikon"
          />
          <div className="grid gap-3 @lg:grid-cols-2">
            <InputDiketik
                id={`${b}-tglRujukan`}
                label="Tanggal rujukan"
                wajib
                galatLuar={galat.tglRujukan}
                value={draft.tglRujukan}
                onChange={(v) => set("tglRujukan", v)}
                urai={uraiTanggal}
                keTeks={keTeksTanggal}
                placeholder="dd/mm/yyyy"
                contoh="Ketik dd/mm/yyyy, contoh 12/03/2026"
                pratinjau={fmtTanggalPanjang}
                pintasan={[{ label: "Hari ini", nilai: () => hariIni }, { label: "Kemarin", nilai: () => geserTanggal(hariIni, -1) }]}
              />
            <Medan id={`${b}-ppkRujukan`} label="Kode PPK perujuk" wajib galat={galat.ppkRujukan} hint="Kode faskes yang merujuk, mis. 0107B001.">
              {(desc, salah) => (
                <Input
                  id={`${b}-ppkRujukan`}
                  value={draft.ppkRujukan}
                  onChange={(e) => set("ppkRujukan", e.target.value.trim().toUpperCase())}
                  maxLength={20}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={salah}
                  aria-describedby={desc}
                  className={cn(MEDAN_INPUT, "tabular-nums")}
                />
              )}
            </Medan>
          </div>
        </Bagian>
      ) : (
        <Catatan nada="sky" ikon={Share2} judul="Rujukan internal RS">
          {unit === "IGD" ? "Gawat darurat" : "Rawat inap"} memakai rujukan internal (Faskes 2). Nomor dan tanggal rujukan dibuat
          otomatis oleh sistem.
        </Catatan>
      )}

      {ranap && (
        <Bagian id={`${b}-h-kelas`} ikon={BedDouble} judul="Kelas rawat & SPRI" ket={`Hak kelas peserta: Kelas ${draft.klsRawatHak || "—"}`} nada="emerald">
          <BarisSakelar
            id={`${b}-naikKelas`}
            label="Naik kelas atas permintaan pasien"
            ket="Selisih biaya kelas yang lebih tinggi tidak ditanggung BPJS Kesehatan."
            checked={draft.naikKelas}
            onChange={(v) => set("naikKelas", v)}
          />
          {draft.naikKelas && (
            <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset">
              <PilihanRadio id={`${b}-klsRawatNaik`} label="Naik ke kelas" opsi={KLS_NAIK_OPTS} value={draft.klsRawatNaik}
                onChange={(v) => set("klsRawatNaik", v)} wajib galat={galat.klsRawatNaik} />
              <PilihanRadio id={`${b}-pembiayaan`} label="Selisih biaya ditanggung oleh" opsi={PEMBIAYAAN_OPTS} value={draft.pembiayaan}
                onChange={(v) => set("pembiayaan", v)} varian="ikon" wajib galat={galat.pembiayaan} />
              {draft.pembiayaan && draft.pembiayaan !== "1" && (
                <Medan id={`${b}-penanggungJawab`} label="Nama penanggung jawab biaya" wajib galat={galat.penanggungJawab} className="@lg:max-w-sm">
                  {(desc, salah) => (
                    <Input
                      id={`${b}-penanggungJawab`}
                      value={draft.penanggungJawab}
                      onChange={(e) => set("penanggungJawab", e.target.value)}
                      placeholder={draft.pembiayaan === "2" ? "Nama perusahaan" : "Nama asuransi"}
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
          <PilihSkdp
            id={`${b}-skdpNoSurat`}
            jenis="spri"
            patientId={patientId}
            noRM={noRM}
            noKartu={draft.noKartu}
            kunjunganId={kunjunganId}
            value={draft.skdpNoSurat}
            onPick={onPickSkdp}
            onKetik={(v) => set("skdpNoSurat", v)}
            galat={galat.skdpNoSurat}
          />
        </Bagian>
      )}

      {jalan && (
        <Bagian id={`${b}-h-layanan`} ikon={Stethoscope} judul="Layanan" ket="Tujuan kunjungan & dokter yang melayani." nada="emerald">
          <PilihanRadio id={`${b}-tujuanKunj`} label="Tujuan kunjungan" opsi={TUJUAN_OPTS} value={draft.tujuanKunj}
            onChange={(v) => set("tujuanKunj", v as SepDraft["tujuanKunj"])} />
          {draft.tujuanKunj === "1" ? (
            <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset">
              <PilihanRadio id={`${b}-flagProcedure`} label="Jenis prosedur" opsi={FLAG_PROSEDUR_OPTS} value={draft.flagProcedure || "0"}
                onChange={(v) => set("flagProcedure", v as SepDraft["flagProcedure"])} />
              <PilihanRadio id={`${b}-kdPenunjang`} label="Penunjang" opsi={PENUNJANG_OPTS} value={draft.kdPenunjang}
                onChange={(v) => set("kdPenunjang", v)} wajib galat={galat.kdPenunjang} />
            </div>
          ) : (
            <PilihanRadio id={`${b}-assesmentPel`} label="Asesmen pelayanan" hint="Opsional — isi bila kunjungan lanjutan karena kondisi hari sebelumnya."
              opsi={ASESMEN_OPTS} value={draft.assesmentPel} onChange={(v) => set("assesmentPel", v)} bolehKosong />
          )}
          <Medan id={`${b}-dpjpLayan`} label="DPJP pelayanan" hint="Kode DPJP BPJS dari Mapping Hub › DPJP BPJS. Dokter yang belum dipetakan tidak bisa dipilih." className="@lg:max-w-md">
            {(desc, salah) => (
              <PilihDpjp id={`${b}-dpjpLayan`} value={draft.dpjpLayan} onChange={(v) => set("dpjpLayan", v)} daftar={dpjp}
                galatMuat={dpjpGalat} invalid={salah} describedBy={desc} />
            )}
          </Medan>
          <BarisSakelar
            id={`${b}-poliEksekutif`}
            label="Poli eksekutif"
            ket="Pelayanan di poli eksekutif — selisih tarif tidak ditanggung BPJS Kesehatan."
            checked={draft.poliEksekutif === "1"}
            onChange={(v) => set("poliEksekutif", v ? "1" : "0")}
          />
        </Bagian>
      )}

      {rj && (
        <Bagian id={`${b}-h-kontrol`} ikon={FileSearch} judul="Surat kontrol" ket="Opsional — isi bila kunjungan ini kontrol dengan surat kontrol BPJS." nada="slate">
          <PilihSkdp
            id={`${b}-skdpNoSurat`}
            jenis="kontrol"
            patientId={patientId}
            noRM={noRM}
            noKartu={draft.noKartu}
            kunjunganId={kunjunganId}
            value={draft.skdpNoSurat}
            onPick={onPickSkdp}
            onKetik={(v) => set("skdpNoSurat", v)}
            galat={galat.skdpNoSurat}
          />
        </Bagian>
      )}

      <Bagian id={`${b}-h-dx`} ikon={ClipboardPlus} judul="Diagnosa awal" nada="emerald"
        ket={ranap ? "Kosong = memakai diagnosa utama kunjungan dari rekam medis." : undefined}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={`${b}-diagAwal`} className="text-[11px] font-medium text-slate-600">
            Diagnosa awal (ICD-10)
            {!ranap && <span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>}
          </label>
          <PilihDiagnosa
            id={`${b}-diagAwal`}
            value={diag}
            onChange={onDiag}
            saran={saran}
            invalid={!!galat.diagAwal}
            describedBy={galat.diagAwal ? `${b}-diagAwal-galat` : undefined}
          />
          <Galat id={`${b}-diagAwal-galat`}>{galat.diagAwal}</Galat>
        </div>
      </Bagian>

      <Bagian id={`${b}-h-laka`} ikon={Car} judul="Kecelakaan" nada="amber"
        ket="Data lengkap & lokasi kejadian dikelola di tab Data Kecelakaan, lalu disinkronkan ke SEP."
      >
        <PilihanRadio id={`${b}-lakaLantas`} label="Jenis kasus" opsi={LAKA_OPTS} value={draft.lakaLantas}
          onChange={(v) => set("lakaLantas", v as SepDraft["lakaLantas"])} varian="ikon" />
        {laka && (
          <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset">
            <div className="grid gap-3 @lg:grid-cols-2">
              <InputDiketik
                  id={`${b}-tglKejadian`}
                  label="Tanggal kejadian"
                  wajib
                  galatLuar={galat.tglKejadian}
                  value={draft.tglKejadian}
                  onChange={(v) => set("tglKejadian", v)}
                  urai={uraiTanggal}
                  keTeks={keTeksTanggal}
                  placeholder="dd/mm/yyyy"
                  contoh="Ketik dd/mm/yyyy, contoh 12/03/2026"
                  pratinjau={fmtTanggalPanjang}
                  pintasan={[{ label: "Hari ini", nilai: () => hariIni }]}
                />
              <Medan id={`${b}-noLP`} label="No. laporan polisi" hint="Opsional — boleh menyusul lewat tab Data Kecelakaan.">
                {(desc) => (
                  <Input id={`${b}-noLP`} value={draft.noLP} onChange={(e) => set("noLP", e.target.value)} maxLength={30}
                    autoComplete="off" spellCheck={false} aria-describedby={desc} className={cn(MEDAN_INPUT, "tabular-nums")} />
                )}
              </Medan>
            </div>
            <Medan id={`${b}-keteranganLaka`} label="Kronologi singkat">
              {(desc) => (
                <Input id={`${b}-keteranganLaka`} value={draft.keteranganLaka} onChange={(e) => set("keteranganLaka", e.target.value)}
                  maxLength={100} autoComplete="off" aria-describedby={desc} className={MEDAN_INPUT} />
              )}
            </Medan>
            <BarisSakelar
              id={`${b}-suplesi`}
              label="Perawatan lanjutan (suplesi)"
              ket="Kelanjutan perawatan kecelakaan yang sama — tautkan ke SEP awal."
              checked={draft.suplesi === "1"}
              onChange={(v) => set("suplesi", v ? "1" : "0")}
            />
            {draft.suplesi === "1" && (
              <Medan id={`${b}-noSepSuplesi`} label="No. SEP awal" wajib galat={galat.noSepSuplesi} className="@lg:max-w-xs">
                {(desc, salah) => (
                  <Input id={`${b}-noSepSuplesi`} value={draft.noSepSuplesi}
                    onChange={(e) => set("noSepSuplesi", e.target.value.trim().toUpperCase())} maxLength={19}
                    autoComplete="off" spellCheck={false} aria-invalid={salah} aria-describedby={desc}
                    className={cn(MEDAN_INPUT, "tabular-nums")} />
                )}
              </Medan>
            )}
          </div>
        )}
      </Bagian>

      <Bagian id={`${b}-h-lain`} ikon={ShieldPlus} judul="Penjaminan lain">
        <BarisSakelar id={`${b}-cob`} label="Peserta punya asuransi lain (COB)" ket="Koordinasi manfaat dengan asuransi kesehatan tambahan."
          checked={draft.cob === "1"} onChange={(v) => set("cob", v ? "1" : "0")} />
        <BarisSakelar id={`${b}-katarak`} label="Kasus katarak" ket="Tandai bila pelayanan untuk operasi katarak."
          checked={draft.katarak === "1"} onChange={(v) => set("katarak", v ? "1" : "0")} />
      </Bagian>

      <Bagian id={`${b}-h-kontak`} ikon={Phone} judul="Kontak & catatan">
        <Medan id={`${b}-noTelp`} label="No. telepon peserta" wajib galat={galat.noTelp} hint="Terisi dari data pasien — nomor yang bisa dihubungi BPJS." className="@lg:max-w-xs">
          {(desc, salah) => (
            <Input id={`${b}-noTelp`} type="tel" inputMode="tel" autoComplete="tel" value={draft.noTelp}
              onChange={(e) => set("noTelp", e.target.value)} maxLength={20} aria-invalid={salah} aria-describedby={desc}
              className={cn(MEDAN_INPUT, "tabular-nums")} />
          )}
        </Medan>
        <Medan
          id={`${b}-catatan`}
          label="Catatan SEP"
          galat={galat.catatan}
          hint={
            <span className={cn("tabular-nums", draft.catatan.length > MAKS_CATATAN - 20 && "font-medium text-amber-800")}>
              {draft.catatan.length}/{MAKS_CATATAN} karakter
            </span>
          }
        >
          {(desc, salah) => (
            <Textarea id={`${b}-catatan`} value={draft.catatan} onChange={(e) => set("catatan", e.target.value)} maxLength={MAKS_CATATAN}
              placeholder="Opsional — tercetak pada lembar SEP" aria-invalid={salah} aria-describedby={desc}
              className="min-h-16 rounded-lg border-0 bg-slate-100 text-base shadow-none focus-visible:bg-white focus-visible:ring-ring/40 md:text-sm" />
          )}
        </Medan>
      </Bagian>
    </div>
  );
}
