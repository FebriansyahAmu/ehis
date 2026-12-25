"use client";

// Tab "Ubah Penjamin" (detail kunjungan) — shadcn, 2 kolom berdasar lebar wadah (container query):
//   Kiri  · Jenis penjamin (RadioGroup kartu) → rincian per jenis:
//           BPJS: cek kepesertaan → kartu peserta → "Isi data SEP" (dialog TerbitSepDialog) atau
//                 "Simpan tanpa SEP" · Umum / BPJS Ketenagakerjaan / Asuransi: isian ringkas.
//         · Bilah aksi lengket (xs): status perubahan + Kembalikan + aksi utama.
//   Kanan · Ringkasan "Saat ini → Akan menjadi" (amber = belum disimpan) + apa yang ikut berubah.
// Semua penyimpanan lewat dialog konfirmasi (KonfirmasiRujukan) — SEP lewat dialog bertahap.
// Kunjungan dibatalkan / tanpa izin `registration.kunjungan:update` → hanya-baca. Pasien demo (id
// non-UUID) → simpan disimulasikan lokal, SEP tidak bisa diterbitkan.
// Sesudah simpan / SEP terbit → `onSaved(patch)` memperbarui data kunjungan di KunjunganTabs.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, FileCheck, Lock, Printer, ShieldCheck, TriangleAlert, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { KonfirmasiBuang } from "@/components/shared/draf/KonfirmasiBuang";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { SepPrintModal } from "@/components/registration/patient/modals/daftar-kunjungan/SepCetak";
import { useSession } from "@/contexts/SessionContext";
import { useCatatDraf } from "@/hooks/useCatatDraf";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { changePenjamin, type KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatientNoKartu } from "@/lib/api/patients";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { dtoDetailToKunjunganRecord } from "../../patient/kunjunganRiwayatApi";
import type { KunjunganTabId } from "../KunjunganTabs";
import { Bagian, Catatan } from "./kecelakaan/kecelakaanShared";
import { KonfirmasiRujukan, type PermintaanKonfirmasi } from "./rujukan/KonfirmasiRujukan";
import {
  NAKER_NAMA, NONBPJS_TIPE, groupDigits, isFullNoKartu, optOf, savedLabel, typeOf, type PenjaminType,
} from "./penjamin/penjaminConfig";
import { PilihJenisPenjamin } from "./penjamin/PilihJenisPenjamin";
import { CekKepesertaan } from "./penjamin/CekKepesertaan";
import { IsianAsuransi, IsianNaker, IsianUmum } from "./penjamin/IsianNonBpjs";
import { Rincian, RingkasanPenjamin, type SisiPenjamin } from "./penjamin/RingkasanPenjamin";
import { bukaPenjamin, dataBerubah, dataTersimpan, DRAF_PENJAMIN, type IsianPenjamin } from "./penjamin/isianPenjamin";
import { DRAF_SEP } from "./penjamin/terbitSep/isianTerbitSep";
import { TerbitSepDialog } from "./penjamin/terbitSep/TerbitSepDialog";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Field kunjungan yang berubah sesudah penjamin disimpan / SEP terbit. */
export type PenjaminPatch = Pick<KunjunganRecord, "penjamin" | "noPenjamin" | "noSEP">;

const JUDUL_BUANG = "Buang isian penjamin?";

const RINCIAN: Record<PenjaminType, { judul: string; ket: string }> = {
  "bpjs-jkn": { judul: "Kepesertaan JKN", ket: "Verifikasi status peserta sebelum SEP diterbitkan." },
  umum: { judul: "Tarif umum", ket: "Pasien membayar sendiri sesuai tarif umum RS." },
  "bpjs-naker": { judul: "BPJS Ketenagakerjaan", ket: "Penjamin kecelakaan kerja / penyakit akibat kerja." },
  asuransi: { judul: "Data asuransi", ket: "Asuransi swasta atau jaminan perusahaan." },
};

const pesanGalat = (err: unknown) =>
  err instanceof ApiError ? err.message : "Gagal menyimpan. Periksa koneksi lalu coba lagi.";

export function PenjaminForm({
  kunjungan, patient, onSaved, onNavigate,
}: {
  kunjungan: KunjunganRecord;
  patient: PatientMaster;
  onSaved: (patch: PenjaminPatch) => void;
  /** Pindah tab (Update SEP / Data Kecelakaan). */
  onNavigate?: (tab: KunjunganTabId) => void;
}) {
  const id = useId();
  const formId = `${id}-form`;
  const { can, loading: sesiMemuat } = useSession();
  const currentType = typeOf(kunjungan.penjamin);
  const isDb = UUID_RE.test(kunjungan.id);
  const terkunci =
    kunjungan.status === "Dibatalkan" ? "Kunjungan dibatalkan — penjamin tidak dapat diubah."
    : !sesiMemuat && !can("registration.kunjungan", "update") ? "Akun Anda tidak berwenang mengubah penjamin kunjungan — hanya dapat melihat."
    : null;

  // No. Kartu BPJS PENUH (un-mask) dari jaminan pasien tersimpan → isi awal pencarian kepesertaan.
  const [noKartuDb, setNoKartuDb] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!UUID_RE.test(patient.id)) return;
    const ac = new AbortController();
    getPatientNoKartu(patient.id, ac.signal)
      .then(({ noKartu }) => { if (noKartu) setNoKartuDb(noKartu); })
      .catch(() => { /* cadangan: nomor kunjungan / termasker */ });
    return () => ac.abort();
  }, [patient.id]);
  const savedNoKartu = kunjungan.noPenjamin || noKartuDb || patient.penjamin.nomor || "";

  const [awal, setAwal] = useState(() => dataTersimpan(patient));
  const isianAwal: IsianPenjamin = { ...awal, jenis: currentType, peserta: null };
  const [lanjutan, setLanjutan] = useState(() => bukaPenjamin(kunjungan.id, isianAwal));
  const [isian, setIsian] = useState(lanjutan.isian);
  const { jenis: selected, nama: asuransiNama, polis, kpj, peserta } = isian;
  const ubah = (patch: Partial<IsianPenjamin>) => setIsian((lama) => ({ ...lama, ...patch }));
  const [pesanCek, setPesanCek] = useState<string | null>(null);
  const [sepOpen, setSepOpen] = useState(false);
  const [tanyaBuang, setTanyaBuang] = useState(false);
  const [coba, setCoba] = useState(false);
  const [minta, setMinta] = useState<PermintaanKonfirmasi | null>(null);
  const [hasil, setHasil] = useState<KunjunganDTO | null>(null);
  const [cetak, setCetak] = useState(false);

  const cariRef = useRef<HTMLInputElement>(null);
  const namaRef = useRef<HTMLInputElement>(null);

  const isBpjs = selected === "bpjs-jkn";
  const changed = selected !== currentType;
  const galatNama = coba && selected === "asuransi" && !asuransiNama.trim() ? "Isi nama asuransi sebelum menyimpan." : undefined;
  const berubah = changed || dataBerubah(isian, awal);
  const adaIsianSep = useAdaDraf(DRAF_SEP, kunjungan.id);
  const isianTertahan = [...(berubah ? [DRAF_PENJAMIN.nama] : []), ...(adaIsianSep ? [DRAF_SEP.nama] : [])];
  useCatatDraf(DRAF_PENJAMIN, kunjungan.id, isian, terkunci ? "belum-siap" : berubah ? "berubah" : "tetap");

  const pilih = (jenis: PenjaminType) => {
    ubah({ jenis });
    setPesanCek(null);
    setCoba(false);
  };

  const kembalikan = () => {
    DRAF_SEP.buang(kunjungan.id);
    setIsian(isianAwal);
    setLanjutan({ isian: isianAwal, pada: null });
    setPesanCek(null);
    setCoba(false);
    setTanyaBuang(false);
  };

  const terapkan = (patch: PenjaminPatch) => {
    DRAF_PENJAMIN.buang(kunjungan.id);
    setLanjutan((lama) => ({ ...lama, pada: null }));
    onSaved(patch);
  };

  // ── Simpan non-BPJS (lewat konfirmasi) ──
  const ajukan = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (terkunci || isBpjs || !berubah) return;
    if (selected === "asuransi" && !asuransiNama.trim()) {
      setCoba(true);
      namaRef.current?.focus();
      return;
    }
    const t = selected;
    const nomor = t === "asuransi" ? polis.trim() : t === "bpjs-naker" ? kpj.trim() : "";
    const label = savedLabel(t, asuransiNama);
    const patch: PenjaminPatch = { penjamin: label, noPenjamin: nomor || undefined };
    const dampak = [
      changed && "Tagihan kunjungan ini memakai penjamin baru.",
      t !== "umum" && "Nama & nomor disimpan sebagai jaminan utama pasien.",
      changed && kunjungan.noSEP && `SEP ${kunjungan.noSEP} tidak dibatalkan otomatis — batalkan terpisah bila tidak dipakai.`,
      !isDb && "Pasien demo — perubahan hanya di layar ini, tidak tersimpan ke server.",
    ].filter(Boolean).join(" ");
    setMinta({
      judul: changed ? `Ganti penjamin ke ${optOf(t).label}?` : "Perbarui data penjamin?",
      deskripsi: `Kunjungan ${kunjungan.noKunjungan} · ${patient.name}`,
      baris: [
        ["Saat ini", kunjungan.penjamin?.trim() || optOf(currentType).label],
        ["Menjadi", label],
        ...(nomor ? [[t === "bpjs-naker" ? "No. KPJ" : "No. polis", nomor] as const] : []),
      ],
      dampak,
      nada: changed ? "amber" : "emerald",
      labelAksi: "Simpan penjamin",
      ikonAksi: Check,
      jalankan: async () => {
        if (!isDb) {
          await new Promise((r) => setTimeout(r, 400));
          return;
        }
        try {
          await changePenjamin(kunjungan.id, {
            penjaminTipe: NONBPJS_TIPE[t],
            issueSep: false,
            penjaminNama: t === "bpjs-naker" ? NAKER_NAMA : t === "asuransi" ? asuransiNama.trim() : undefined,
            noPolis: nomor || undefined,
          });
        } catch (err) {
          throw new Error(pesanGalat(err));
        }
      },
      sesudah: () => {
        toast.success("Penjamin diperbarui", isDb ? label : `${label} (demo — tidak disimpan)`);
        setAwal({ nama: asuransiNama.trim(), polis: polis.trim(), kpj: kpj.trim() });
        setCoba(false);
        DRAF_SEP.buang(kunjungan.id);
        terapkan(patch);
      },
    });
  };

  // ── BPJS ──
  const mintaCekDulu = () => {
    setPesanCek("Cek kepesertaan dulu sebelum mengisi data SEP.");
    requestAnimationFrame(() => cariRef.current?.focus());
  };

  const bukaSep = () => (peserta ? setSepOpen(true) : mintaCekDulu());

  const simpanTanpaSep = () => {
    if (!peserta) return mintaCekDulu();
    const tipe = peserta.jenis === "PBI" ? "BPJS_PBI" : "BPJS_Non_PBI";
    setMinta({
      judul: "Ganti ke BPJS tanpa menerbitkan SEP?",
      deskripsi: `Kunjungan ${kunjungan.noKunjungan} · ${patient.name}`,
      baris: [
        ["Saat ini", kunjungan.penjamin?.trim() || optOf(currentType).label],
        ["Menjadi", `BPJS ${peserta.jenis}`],
        ["No. kartu", <span key="k" className="tabular-nums">{groupDigits(peserta.noKartu)}</span>],
      ],
      dampak: kunjungan.noSEP
        ? `SEP ${kunjungan.noSEP} tetap dipakai. Kartu ini menjadi jaminan utama pasien.`
        : "SEP belum terbit — terbitkan nanti dari tab ini. Kartu ini menjadi jaminan utama pasien.",
      nada: "amber",
      labelAksi: "Simpan tanpa SEP",
      ikonAksi: Check,
      jalankan: async () => {
        try {
          const { kunjungan: dto } = await changePenjamin(kunjungan.id, { penjaminTipe: tipe, issueSep: false, noKartu: peserta.noKartu });
          const r = dtoDetailToKunjunganRecord(dto);
          terapkan({ penjamin: r.penjamin, noPenjamin: r.noPenjamin, noSEP: r.noSEP });
        } catch (err) {
          throw new Error(pesanGalat(err));
        }
      },
      sesudah: () => toast.success("Penjamin diperbarui", `BPJS ${peserta.jenis} — SEP belum diterbitkan`),
    });
  };

  const sepTerbit = (dto: KunjunganDTO) => {
    setHasil(dto);
    ubah({ peserta: null });
    const r = dtoDetailToKunjunganRecord(dto);
    terapkan({ penjamin: r.penjamin, noPenjamin: r.noPenjamin, noSEP: r.noSEP });
  };

  // ── Ringkasan ──
  const current: SisiPenjamin = {
    type: currentType,
    label: kunjungan.penjamin?.trim() || optOf(currentType).label,
    rincian: (
      <>
        {currentType === "bpjs-jkn" && savedNoKartu && (
          <Rincian>{isFullNoKartu(savedNoKartu) ? groupDigits(savedNoKartu) : savedNoKartu}</Rincian>
        )}
        {kunjungan.noSEP ? <Rincian nada="emerald">SEP {kunjungan.noSEP}</Rincian>
          : currentType === "bpjs-jkn" ? <Rincian>Belum ada SEP</Rincian> : null}
      </>
    ),
  };

  const next: SisiPenjamin | null = !berubah ? null : {
    type: selected,
    label:
      selected === "bpjs-jkn" ? (peserta ? `BPJS ${peserta.jenis}` : "BPJS / JKN")
      : selected === "asuransi" ? (asuransiNama.trim() ? `Asuransi · ${asuransiNama.trim()}` : "Asuransi lain")
      : optOf(selected).label,
    rincian:
      selected === "bpjs-jkn" ? (
        peserta ? (
          <>
            <Rincian nada="emerald">Peserta {peserta.status.toLowerCase()} · {peserta.kelas}</Rincian>
            <Rincian>{groupDigits(peserta.noKartu)}</Rincian>
          </>
        ) : <Rincian>Menunggu cek kepesertaan</Rincian>
      ) : selected === "umum" ? (
        <Rincian>Tarif umum · bayar di Kasir</Rincian>
      ) : selected === "bpjs-naker" ? (
        kpj.trim() ? <Rincian>KPJ {kpj.trim()}</Rincian> : <Rincian>No. KPJ belum diisi</Rincian>
      ) : (
        <>
          {!asuransiNama.trim() && <Rincian nada="amber">Nama asuransi wajib diisi</Rincian>}
          {polis.trim() ? <Rincian>Polis {polis.trim()}</Rincian> : <Rincian>No. polis belum diisi</Rincian>}
        </>
      ),
  };

  const dampak: string[] = [];
  if (changed) dampak.push("Tagihan kunjungan ini memakai penjamin baru.");
  if (isBpjs) {
    dampak.push("Kartu peserta menjadi jaminan utama pasien.");
    dampak.push(kunjungan.noSEP ? `SEP ${kunjungan.noSEP} digantikan bila SEP baru diterbitkan.` : "SEP diterbitkan lewat dialog Data SEP.");
  } else if (selected === "umum") {
    if (changed) dampak.push("Pembayaran memakai tarif umum di Kasir.");
  } else if (berubah) {
    dampak.push("Nama & nomor disimpan sebagai jaminan utama pasien.");
  }
  if (!isBpjs && changed && kunjungan.noSEP) dampak.push(`SEP ${kunjungan.noSEP} tidak dibatalkan otomatis.`);

  // ── Bilah aksi ──
  const status = isBpjs
    ? peserta
      ? { teks: `Peserta ${peserta.nama} terverifikasi — lanjutkan ke data SEP.`, nada: "emerald" as const }
      : changed
        ? { teks: `${current.label} → BPJS / JKN · cek kepesertaan dulu.`, nada: "amber" as const }
        : { teks: "Cek kepesertaan untuk menerbitkan SEP kunjungan ini.", nada: "slate" as const }
    : berubah
      ? { teks: `Perubahan: ${current.label} → ${next?.label}`, nada: "amber" as const }
      : { teks: "Belum ada perubahan.", nada: "slate" as const };
  const titik = { emerald: "bg-emerald-500", amber: "bg-amber-500", slate: "bg-slate-300" }[status.nada];

  const opt = optOf(selected);

  return (
    <div data-accent="emerald" className="@container flex w-full flex-col gap-4 text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Ubah Penjamin</h2>
          <p className="text-xs text-muted-foreground">
            Ganti penjamin kunjungan <span className="font-medium text-slate-700 tabular-nums">{kunjungan.noKunjungan}</span> —
            berlaku untuk tagihan kunjungan ini.
          </p>
        </div>
      </header>

      {terkunci && <Catatan nada="amber" ikon={Lock}>{terkunci}</Catatan>}
      {!terkunci && lanjutan.pada !== null && isianTertahan.length > 0 && (
        <LanjutanDraf pada={lanjutan.pada} judulBuang={JUDUL_BUANG} isian={isianTertahan} onUlang={kembalikan}>
          {adaIsianSep && !peserta && " Cek kepesertaan lagi untuk melanjutkan data SEP."}
        </LanjutanDraf>
      )}

      {hasil && (
        hasil.sepError ? (
          <Catatan
            nada="amber"
            ikon={TriangleAlert}
            judul="Penjamin diganti ke BPJS — SEP belum terbit"
            aksi={
              <Button type="button" variant="ghost" size="xs" onClick={() => setHasil(null)} className={cn(SENTUH, "shrink-0")}>
                <X aria-hidden="true" />
                <span className="sr-only">Tutup pemberitahuan</span>
              </Button>
            }
          >
            BPJS {hasil.sepError.code}: {hasil.sepError.message}. Perbaiki datanya lalu terbitkan lagi dari tab ini.
          </Catatan>
        ) : hasil.sep?.noSep ? (
          <Catatan
            nada="emerald"
            ikon={FileCheck}
            judul={`SEP ${hasil.sep.noSep} terbit`}
            aksi={
              <div className="flex shrink-0 flex-wrap items-center gap-1">
                <Button type="button" variant="outline" size="xs" onClick={() => setCetak(true)} className={cn(SENTUH, "bg-white")}>
                  <Printer aria-hidden="true" />
                  Cetak SEP
                </Button>
                <Button type="button" variant="ghost" size="xs" onClick={() => setHasil(null)} className={SENTUH}>
                  <X aria-hidden="true" />
                  <span className="sr-only">Tutup pemberitahuan</span>
                </Button>
              </div>
            }
          >
            Penjamin kunjungan kini BPJS dan SEP tersimpan. Koreksi data SEP berikutnya lewat tab Update SEP.
          </Catatan>
        ) : null
      )}

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <fieldset disabled={!!terkunci} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
            <legend className="sr-only">Penjamin kunjungan</legend>

            <Bagian id={`${id}-jenis`} ikon={ShieldCheck} judul="Jenis penjamin" ket="Jenis yang dipilih menentukan data yang perlu dilengkapi." nada="emerald">
              <PilihJenisPenjamin idLabel={`${id}-jenis`} value={selected} current={currentType} onChange={pilih} disabled={!!terkunci} />
            </Bagian>

            <Bagian id={`${id}-rincian`} ikon={opt.icon} judul={RINCIAN[selected].judul} ket={RINCIAN[selected].ket}>
              {isBpjs && kunjungan.noSEP && (
                <Catatan
                  nada="amber"
                  judul={`Kunjungan ini sudah punya SEP ${kunjungan.noSEP}`}
                  aksi={onNavigate && (
                    <Button type="button" variant="outline" size="xs" onClick={() => onNavigate("update-sep")} className={cn(SENTUH, "shrink-0 bg-white")}>
                      Update SEP
                      <ArrowRight aria-hidden="true" />
                    </Button>
                  )}
                >
                  Menerbitkan SEP baru menggantikan SEP tersebut. Hanya ingin mengoreksi data SEP? Gunakan Update SEP.
                </Catatan>
              )}
              {isBpjs && !isDb && (
                <Catatan nada="slate">Pasien demo — kepesertaan bisa dicoba, tetapi SEP tidak dapat diterbitkan ke server.</Catatan>
              )}
              {!isBpjs && changed && kunjungan.noSEP && (
                <Catatan nada="amber" judul={`SEP ${kunjungan.noSEP} tidak dibatalkan otomatis`}>
                  Mengganti penjamin tidak membatalkan SEP. Batalkan SEP secara terpisah bila tidak dipakai lagi.
                </Catatan>
              )}

              <div hidden={!isBpjs}>
                <CekKepesertaan
                  // Remount saat No. Kartu penuh dari DB tiba (async) → isian pencarian terisi nomor tersimpan.
                  key={noKartuDb ? "db" : "awal"}
                  defaultNoKartu={noKartuDb || kunjungan.noPenjamin || patient.penjamin.nomor || ""}
                  patientName={patient.name}
                  savedNoKartu={savedNoKartu}
                  result={peserta}
                  onResult={(hasilCek) => ubah({ peserta: hasilCek })}
                  inputRef={cariRef}
                  pesanLuar={pesanCek}
                  onPesanLuarClear={() => setPesanCek(null)}
                  disabled={!!terkunci}
                />
              </div>

              <form id={formId} hidden={isBpjs} noValidate onSubmit={ajukan} aria-labelledby={`${id}-rincian`}>
                <div hidden={selected !== "umum"}>
                  <IsianUmum />
                </div>
                <div hidden={selected !== "bpjs-naker"}>
                  <IsianNaker id={`${id}-naker`} kpj={kpj} onKpj={(nilai) => ubah({ kpj: nilai })} onBukaKecelakaan={onNavigate && (() => onNavigate("kecelakaan"))} />
                </div>
                <div hidden={selected !== "asuransi"}>
                  <IsianAsuransi
                    id={`${id}-asuransi`}
                    nama={asuransiNama}
                    onNama={(nilai) => ubah({ nama: nilai })}
                    polis={polis}
                    onPolis={(nilai) => ubah({ polis: nilai })}
                    galat={galatNama}
                    namaRef={namaRef}
                  />
                </div>
              </form>
            </Bagian>
          </fieldset>

          {!terkunci && (
            <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white/95 px-3 py-2.5 shadow-md ring-1 ring-slate-200 backdrop-blur supports-backdrop-filter:bg-white/80">
              <p role="status" className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
                <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", titik)} />
                <span className={cn("min-w-0", status.nada === "amber" ? "font-medium text-amber-900" : status.nada === "emerald" ? "text-emerald-900" : "text-muted-foreground")}>
                  {status.teks}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {isianTertahan.length > 0 && (
                  <Button type="button" variant="ghost" size="xs" onClick={adaIsianSep ? () => setTanyaBuang(true) : kembalikan} className={SENTUH}>
                    <Undo2 aria-hidden="true" />
                    Kembalikan
                  </Button>
                )}
                {isBpjs ? (
                  <>
                    {peserta && isDb && (
                      <Button type="button" variant="outline" size="xs" onClick={simpanTanpaSep} className={SENTUH}>
                        Simpan tanpa SEP
                      </Button>
                    )}
                    <Button type="button" size="xs" onClick={bukaSep} disabled={!isDb} className={SENTUH}>
                      <FileCheck aria-hidden="true" />
                      {peserta ? "Isi data SEP" : "Terbitkan SEP"}
                    </Button>
                  </>
                ) : (
                  <Button type="submit" form={formId} size="xs" disabled={!berubah} className={SENTUH}>
                    <Check aria-hidden="true" />
                    Simpan penjamin
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        <aside aria-label="Ringkasan penjamin" className="flex min-w-0 flex-col gap-4">
          <RingkasanPenjamin current={current} next={next} dampak={dampak} />
        </aside>
      </div>

      <KonfirmasiRujukan permintaan={minta} onTutup={() => setMinta(null)} />
      {tanyaBuang && (
        <KonfirmasiBuang
          judul={JUDUL_BUANG}
          isian={isianTertahan}
          onBuang={kembalikan}
          onBatal={() => setTanyaBuang(false)}
        />
      )}

      {peserta && isDb && (
        <TerbitSepDialog
          key={peserta.noKartu}
          open={sepOpen}
          onOpenChange={setSepOpen}
          patient={patient}
          kunjungan={kunjungan}
          peserta={peserta}
          onTerbit={sepTerbit}
        />
      )}

      {cetak && hasil && <SepPrintModal kunjungan={hasil} onClose={() => setCetak(false)} />}
    </div>
  );
}
