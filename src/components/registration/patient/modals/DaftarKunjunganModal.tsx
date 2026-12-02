"use client";

// Dialog "Daftarkan kunjungan" (shadcn Dialog) dari dasbor pasien. Langkah adaptif:
//   Kunjungan → Penjamin → Rujukan (BPJS rawat jalan) → Data SEP (BPJS & terbit sekarang) → Periksa.
// • Penanda langkah = <ol> + aria-current="step"; langkah yang sudah dilewati bisa diklik kembali.
//   Pindah langkah → fokus ke judul langkah; hanya langkah aktif yang dirender.
// • Galat tampil sesudah Lanjut (dihitung saat render), fokus ke isian salah pertama.
// • Kolom kanan (dialog lebar) = ringkasan langsung; baris ber-ikon status, bisa diklik ke langkahnya.
// • Form SEP = komponen yang SAMA dengan dialog Terbitkan SEP (tab Ubah Penjamin) → satu sumber.
// • Klik di luar tidak menutup; Esc/Tutup dengan isian berubah → bilah "Buang isian?" (bukan dialog
//   kedua). Selama mengirim, tutup dikunci. SEP ditolak → kembali ke Data SEP + fokus isian penyebab,
//   pilihan "Daftarkan tanpa SEP" (forceSep) atau perbaiki.
// • Sesudah tersimpan → layar hasil di dialog yang sama (Cetak SEP · Buka kunjungan · Selesai).
// Props tetap sama dengan modal lama (PatientDashboard tak perlu berubah selain `initial`).

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CalendarPlus, Check, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { IsianSepBaru, type SetSep } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/IsianSepBaru";
import {
  MEDAN_TOLAK, URUTAN_MEDAN, ringkasanSep, validasiSep, type GalatSep,
} from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/terbitSepTypes";
import { groupDigits, optOf, type PenjaminType } from "@/components/registration/kunjungan/Tabs/penjamin/penjaminConfig";
import { namaDpjp, useDpjpBpjs } from "@/components/registration/kunjungan/Tabs/updateSep/PilihDpjp";
import { getIcdName, type IcdOption } from "@/components/registration/kunjungan/Tabs/rujukan/rujukanTypes";
import type { SaranDiagnosa } from "@/components/registration/kunjungan/Tabs/rujukan/PilihDiagnosa";
import { fmtTanggalPanjang } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanWaktu";
import { BLANK_DRAFT, type BpjsData, type SepDraft } from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import { useSessionOptional } from "@/contexts/SessionContext";
import type { PatientMaster, TipePenjamin } from "@/lib/data";
import { emitTask, setStatus } from "@/lib/antrean/antreanStore";
import { registerKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatientNoKartu } from "@/lib/api/patients";
import { ApiError } from "@/lib/api/client";
import { localYmd } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { PENJAMIN_CFG } from "../config";
import { SepPrintModal } from "./daftar-kunjungan/SepCetak";
import { buildRegisterInput } from "./daftar-kunjungan/daftarKunjunganApi";
import { fokusIsian } from "./daftar-kunjungan/daftarShared";
import { LangkahKunjungan } from "./daftar-kunjungan/LangkahKunjungan";
import { LangkahPenjamin } from "./daftar-kunjungan/LangkahPenjamin";
import { StepRujukan } from "./daftar-kunjungan/StepRujukan";
import { LangkahPeriksa, type KelompokPeriksa } from "./daftar-kunjungan/LangkahPeriksa";
import { RingkasanDaftar } from "./daftar-kunjungan/RingkasanDaftar";
import { HasilDaftar } from "./daftar-kunjungan/HasilDaftar";
import {
  URUTAN_KUNJUNGAN, ringkasDaftar, rujukanLengkap, validasiKelas, validasiKunjungan, validasiPenjamin,
  type GalatKunjungan, type GalatPenjamin,
} from "./daftar-kunjungan/validasiDaftar";
import {
  CARA_MASUK, HAK_TO_RIKELAS, LANGKAH_LABEL, RIKELAS_LABEL, isBpjs, triaseLabel,
  type KelasDecision, type KunjunganForm, type LangkahDaftar, type PenjaminForm, type RujukanPick, type SpriDpjpHint,
} from "./daftar-kunjungan/config";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PPK_RS = "0107R001";
const KLS_KODE: Record<string, "1" | "2" | "3"> = { "Kelas I": "1", "Kelas II": "2", "Kelas III": "3" };
const SUMBER_LABEL: Record<RujukanPick["source"], string> = { masuk: "Rujukan masuk", kontrol: "Kontrol pasca rawat inap" };

type Tolak = { code: string; message: string; field?: string };

function jenisDariPasien(p: PatientMaster): PenjaminType {
  const t = p.penjamin.tipe;
  if (isBpjs(t)) return "bpjs-jkn";
  if (t === "Umum") return "umum";
  return /ketenagakerjaan|naker/i.test(p.penjamin.nama ?? "") ? "bpjs-naker" : "asuransi";
}

function penjaminAwal(p: PatientMaster): PenjaminForm {
  const jenis = jenisDariPasien(p);
  return {
    jenis,
    tipe: p.penjamin.tipe,
    nama: jenis === "asuransi" ? (p.penjamin.nama ?? "") : "",
    kelas: (p.penjamin.kelas ?? "") as PenjaminForm["kelas"],
    noPolis: jenis === "asuransi" ? (p.penjamin.noPolis ?? "") : "",
    kpj: jenis === "bpjs-naker" ? (p.penjamin.noPolis ?? "") : "",
  };
}

/** Daftar DPJP BPJS hanya dimuat bila form SEP benar-benar tampil (bukan untuk pasien umum). */
function DenganDpjp({ children }: { children: (daftar: DpjpTersediaDTO[] | null, galat: boolean) => ReactNode }) {
  const { daftar, galat } = useDpjpBpjs();
  return <>{children(daftar, galat)}</>;
}

export function DaftarKunjunganModal({
  patient, onClose, kodebooking, onRegistered, initial, spriDpjp: spri,
}: {
  patient: PatientMaster;
  onClose: () => void;
  /** Dipicu dari Respon Kedatangan antrean → teruskan status booking. */
  kodebooking?: string;
  /** Sesudah kunjungan tersimpan → dasbor memuat ulang riwayat & jaminan. */
  onRegistered?: (kunjungan: KunjunganDTO) => void;
  /** Isian awal (mis. admisi dari SPRI → unit Rawat Inap). Default = Rawat Jalan. */
  initial?: Partial<KunjunganForm>;
  /** SPRI admisi RI → prefill SPRI & diagnosa SEP + peringatan DPJP berbeda. */
  spriDpjp?: SpriDpjpHint;
}) {
  const b = useId();
  const sesi = useSessionOptional();
  const isDb = UUID_RE.test(patient.id);

  // Tanggal & jam default LOKAL (jam dinding RS) — server mengubahnya ke instan via RS_TIMEZONE.
  const [form, setForm] = useState<KunjunganForm>(() => {
    const unit = initial?.unit ?? "Rawat Jalan";
    const n = new Date();
    return {
      unit,
      tanggal: localYmd(n),
      jam: `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`,
      caraMasuk: CARA_MASUK[unit][0],
      keluhan: "",
      triase: null,
      poli: "",
      poliRuanganId: "",
      kelasKamar: "",
      ruanganId: "",
      ruanganNama: "",
      dpjpId: "",
      dpjpNama: "",
      bedId: "",
      bedNama: "",
      ...initial,
    };
  });
  const ubah = (patch: Partial<KunjunganForm>) => setForm((f) => ({ ...f, ...patch }));

  const [penjamin, setPenjamin] = useState<PenjaminForm>(() => penjaminAwal(patient));
  const jenisAwal = useMemo(() => jenisDariPasien(patient), [patient]);
  const [peserta, setPeserta] = useState<BpjsData | null>(null);
  const [terbitSep, setTerbitSep] = useState(true);
  const [rujukan, setRujukan] = useState<RujukanPick>({ source: "masuk", noRujukan: "", diagnosa: null });
  const [diag, setDiag] = useState<IcdOption | null>(
    spri?.diagKode ? { code: spri.diagKode, name: spri.diagNama || getIcdName(spri.diagKode) } : null,
  );
  const [draft, setDraft] = useState<SepDraft>(() => ({
    ...BLANK_DRAFT,
    noMR: patient.noRM,
    noTelp: patient.noHp ?? "",
    ppkPelayanan: PPK_RS,
    skdpNoSurat: spri?.noReferensi ?? "",
    diagAwal: spri?.diagKode ?? "",
    user: sesi?.session?.namaTampil ?? "Operator Loket",
  }));
  const [kelasKep, setKelasKep] = useState<KelasDecision | null>(null);

  // No. kartu BPJS PENUH dari DB → isian cek kepesertaan terisi (pasien DB saja).
  const [noKartuPenuh, setNoKartuPenuh] = useState<string | undefined>();
  useEffect(() => {
    if (!isDb) return;
    const ac = new AbortController();
    getPatientNoKartu(patient.id, ac.signal)
      .then(({ noKartu }) => { if (noKartu) setNoKartuPenuh(noKartu); })
      .catch(() => { /* cadangan: nomor termasker dari DTO pasien */ });
    return () => ac.abort();
  }, [patient.id, isDb]);

  // ── Turunan ──
  const bpjs = penjamin.jenis === "bpjs-jkn";
  const perluRujukan = bpjs && form.unit === "Rawat Jalan";
  const adaSep = bpjs && terbitSep;
  const langkah = useMemo<LangkahDaftar[]>(
    () => ["kunjungan", "penjamin", ...(perluRujukan ? (["rujukan"] as const) : []), ...(adaSep ? (["sep"] as const) : []), "periksa"],
    [perluRujukan, adaSep],
  );
  const [idx, setIdx] = useState(0);
  const i = Math.min(idx, langkah.length - 1);
  const kini = langkah[i];

  const hakRI = bpjs && penjamin.kelas ? HAK_TO_RIKELAS[penjamin.kelas] : "";
  const kelasBeda = form.unit === "Rawat Inap" && !!hakRI && !!form.kelasKamar && hakRI !== form.kelasKamar;
  // Kamar / hak kelas berubah → keputusan kelas lama tidak berlaku lagi.
  const kunciKelas = `${hakRI}|${form.kelasKamar}`;
  const [kunciKelasLalu, setKunciKelasLalu] = useState(kunciKelas);
  if (kunciKelas !== kunciKelasLalu) {
    setKunciKelasLalu(kunciKelas);
    setKelasKep(null);
  }

  // ── Galat (tampil sesudah Lanjut) ──
  const [coba, setCoba] = useState<Partial<Record<LangkahDaftar, boolean>>>({});
  const galatK: GalatKunjungan = coba.kunjungan ? validasiKunjungan(form) : {};
  const galatP: GalatPenjamin = coba.penjamin ? validasiPenjamin(penjamin, peserta) : {};
  const galatS: GalatSep = coba.sep ? validasiSep(draft, form.unit) : {};
  const galatKelas = coba.periksa ? validasiKelas(kelasBeda, kelasKep) : undefined;
  const [pesanPeserta, setPesanPeserta] = useState<string | null>(null);

  // ── Kirim ──
  const [mengirim, setMengirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  const [tolak, setTolak] = useState<Tolak | null>(null);
  const [hasil, setHasil] = useState<KunjunganDTO | null>(null);
  const [cetak, setCetak] = useState(false);
  const [tanyaBuang, setTanyaBuang] = useState(false);
  const kirimAbort = useRef<AbortController | null>(null);
  useEffect(() => () => kirimAbort.current?.abort(), []);

  // ── Fokus sesudah render ──
  const judulRef = useRef<HTMLHeadingElement>(null);
  const kartuRef = useRef<HTMLInputElement>(null);
  const namaRef = useRef<HTMLInputElement>(null);
  const fokusSetelah = useRef<string | null>(null);
  const [detak, setDetak] = useState(0);
  const fokusNanti = (t: string) => {
    fokusSetelah.current = t;
    setDetak((n) => n + 1);
  };
  useEffect(() => {
    const t = fokusSetelah.current;
    if (!t) return;
    fokusSetelah.current = null;
    requestAnimationFrame(() => {
      if (t === "judul") judulRef.current?.focus();
      else if (t === "kartu") kartuRef.current?.focus();
      else if (t === "asuransi") namaRef.current?.focus();
      else fokusIsian(t);
    });
  }, [detak, i]);

  // Snapshot awal → deteksi isian berubah saat menutup.
  const awal = useRef<string | null>(null);
  const potret = () => JSON.stringify({ form, penjamin, peserta, rujukan, draft, diag, kelasKep });
  useEffect(() => {
    awal.current ??= potret();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Setter SEP + aturan turunan (sama dengan dialog Terbitkan SEP) ──
  const setSep: SetSep = (k, v) =>
    setDraft((d) => {
      const n = { ...d, [k]: v } as SepDraft;
      if (k === "naikKelas" && !v) Object.assign(n, { klsRawatNaik: "", pembiayaan: "", penanggungJawab: "" });
      if (k === "pembiayaan") n.penanggungJawab = v === "1" ? "Pribadi" : d.penanggungJawab === "Pribadi" ? "" : d.penanggungJawab;
      if (k === "tujuanKunj") {
        n.flagProcedure = v === "1" ? d.flagProcedure || "0" : "";
        n.kdPenunjang = v === "1" ? d.kdPenunjang : "";
        n.assesmentPel = v === "1" ? "" : d.assesmentPel;
      }
      if (k === "lakaLantas" && v === "0") Object.assign(n, { noLP: "", tglKejadian: "", keteranganLaka: "", suplesi: "0", noSepSuplesi: "" });
      if (k === "suplesi" && v === "0") n.noSepSuplesi = "";
      return n;
    });
  const ubahDiag = (v: IcdOption | null) => {
    setDiag(v);
    setDraft((d) => ({ ...d, diagAwal: v?.code ?? "" }));
  };

  // ── Penjamin ──
  const tipeDari = (j: PenjaminType, ps: BpjsData | null): TipePenjamin => {
    if (j === "bpjs-jkn") return ps ? (ps.jenis === "PBI" ? "BPJS_PBI" : "BPJS_Non_PBI") : isBpjs(patient.penjamin.tipe) ? patient.penjamin.tipe : "BPJS_Non_PBI";
    if (j === "umum") return "Umum";
    if (j === "asuransi" && patient.penjamin.tipe === "Jamkesda") return "Jamkesda";
    return "Asuransi";
  };
  const gantiJenis = (j: PenjaminType) => setPenjamin((p) => ({ ...p, jenis: j, tipe: tipeDari(j, peserta) }));
  const onPeserta = (r: BpjsData | null) => {
    setPeserta(r);
    setPesanPeserta(null);
    if (!r) return;
    const kls = KLS_KODE[r.kelas] ?? "2";
    setPenjamin((p) => ({ ...p, tipe: tipeDari("bpjs-jkn", r), kelas: kls }));
    setDraft((d) => ({ ...d, noKartu: r.noKartu, namaPeserta: r.nama, klsRawatHak: kls, jenisPeserta: r.jenis }));
  };

  // ── Navigasi ──
  const keLangkah = (target: LangkahDaftar, fokus = "judul") => {
    const t = langkah.indexOf(target);
    if (t < 0) return;
    setGalatKirim(null);
    setIdx(t);
    fokusNanti(fokus);
  };

  /** Data SEP turunan kunjungan & rujukan — diisi tiap masuk langkah Data SEP (bebas diubah sesudahnya). */
  const isiDraftSep = () => {
    const rj = form.unit === "Rawat Jalan";
    const ri = form.unit === "Rawat Inap";
    setDraft((d) => ({
      ...d,
      jnsPelayanan: ri ? "1" : "2",
      tglSep: form.tanggal,
      noMR: patient.noRM,
      poliTujuan: rj ? form.poli : form.unit === "IGD" ? "IGD" : "",
      ...(ri ? {} : { naikKelas: false, klsRawatNaik: "", pembiayaan: "", penanggungJawab: "" }),
      ...(rj
        ? {
            noRujukan: rujukan.noRujukan,
            asalRujukan: rujukan.source === "kontrol" ? ("2" as const) : (rujukan.asalRujukan ?? d.asalRujukan),
            ppkRujukan: rujukan.source === "kontrol" ? d.ppkPelayanan : rujukan.ppkRujukan || d.ppkRujukan,
            tglRujukan: rujukan.tglRujukan || d.tglRujukan,
          }
        : { noRujukan: "", asalRujukan: "2" as const, tglRujukan: form.tanggal, ppkRujukan: PPK_RS }),
    }));
    if (rj && rujukan.diagnosa && (!diag || diag.code !== rujukan.diagnosa.code)) ubahDiag(rujukan.diagnosa);
  };

  const lanjut = () => {
    setGalatKirim(null);
    if (kini === "kunjungan") {
      const g = validasiKunjungan(form);
      const pertama = URUTAN_KUNJUNGAN.find((m) => g[m]);
      if (pertama) {
        setCoba((c) => ({ ...c, kunjungan: true }));
        fokusNanti(`${b}-${pertama}`);
        return;
      }
    }
    if (kini === "penjamin") {
      const g = validasiPenjamin(penjamin, peserta);
      if (g.peserta || g.asuransi) {
        setCoba((c) => ({ ...c, penjamin: true }));
        fokusNanti(g.peserta ? "kartu" : "asuransi");
        return;
      }
    }
    if (kini === "rujukan" && !rujukanLengkap(rujukan)) {
      setCoba((c) => ({ ...c, rujukan: true }));
      fokusNanti("judul");
      return;
    }
    if (kini === "sep") {
      const g = validasiSep(draft, form.unit);
      const pertama = URUTAN_MEDAN.find((m) => g[m]);
      if (pertama) {
        setCoba((c) => ({ ...c, sep: true }));
        fokusNanti(`${b}s-${pertama}`);
        return;
      }
    }
    const berikut = langkah[i + 1];
    if (berikut === "sep") isiDraftSep();
    setIdx(i + 1);
    fokusNanti("judul");
  };

  const kembali = () => {
    setGalatKirim(null);
    setIdx(Math.max(i - 1, 0));
    fokusNanti("judul");
  };

  async function kirim(paksa = false) {
    if (mengirim) return;
    setGalatKirim(null);
    if (!isDb) {
      setGalatKirim("Pasien contoh tidak bisa didaftarkan ke server — gunakan pasien hasil pendaftaran.");
      return;
    }
    if (validasiKelas(kelasBeda, kelasKep)) {
      setCoba((c) => ({ ...c, periksa: true }));
      fokusNanti(kelasKep?.titipan ? `${b}-alasanTitipan` : `${b}-kelas`);
      return;
    }
    setMengirim(true);
    const ac = new AbortController();
    kirimAbort.current = ac;
    try {
      const input = buildRegisterInput({
        patientId: patient.id,
        form,
        penjamin,
        rujukan,
        sepDraft: { ...draft, diagAwal: diag?.code ?? "" },
        issueSep: adaSep,
        needsRujukan: perluRujukan,
        noKartu: bpjs ? peserta?.noKartu : undefined,
        forceSep: paksa,
        titipan: kelasBeda ? kelasKep?.titipan : undefined,
        titipanAlasan: kelasBeda && kelasKep?.titipan ? kelasKep.alasan?.trim() : undefined,
      });
      const { kunjungan, message } = await registerKunjungan(input, ac.signal);
      if (kunjungan.sepError) toast.error("SEP belum terbit", `${kunjungan.sepError.message} — kunjungan tetap terdaftar.`);
      else toast.success(message ?? "Kunjungan terdaftar", kunjungan.sep?.noSep ? `SEP ${kunjungan.sep.noSep} terbit` : `No. ${kunjungan.noKunjungan}`);
      if (kodebooking) {
        emitTask(kodebooking, 3);
        setStatus(kodebooking, "MenungguPoli");
      }
      setTolak(null);
      setTanyaBuang(false);
      setHasil(kunjungan);
      fokusNanti("judul");
      onRegistered?.(kunjungan);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (err instanceof ApiError) {
        const sr = (err.details as { sepReject?: Tolak } | undefined)?.sepReject;
        if (sr) {
          setTolak(sr);
          toast.error("SEP ditolak BPJS", sr.message);
          const medan = sr.field ? MEDAN_TOLAK[sr.field]?.medan : undefined;
          keLangkah("sep", medan ? `${b}s-${medan}` : "judul");
          return;
        }
        const fe = err.fieldErrors();
        setGalatKirim(fe.length ? `${err.message}: ${fe.map((f) => f.message).join(", ")}` : err.message);
      } else {
        setGalatKirim("Gagal mendaftarkan kunjungan — periksa koneksi lalu coba lagi.");
      }
    } finally {
      setMengirim(false);
    }
  }

  // ── Tutup ──
  const tutup = () => {
    if (mengirim) return;
    if (hasil) return onClose();
    if (i > 0 || (awal.current !== null && potret() !== awal.current)) {
      setTanyaBuang(true);
      return;
    }
    onClose();
  };

  // ── Ringkasan ──
  const baris = ringkasDaftar({ form, penjamin, peserta, rujukan, perluRujukan, bpjs, terbitSep });
  const draftEff = { ...draft, diagAwal: diag?.code ?? "" };

  const kelompok: KelompokPeriksa[] = [];
  if (kini === "periksa") {
    const f = form;
    kelompok.push({
      judul: "Kunjungan",
      langkah: "kunjungan",
      baris: [
        { label: "Unit", nilai: f.unit },
        { label: "Waktu", nilai: `${fmtTanggalPanjang(f.tanggal)}, ${f.jam}` },
        { label: "Cara masuk", nilai: f.caraMasuk || "—" },
        ...(f.unit === "Rawat Jalan" ? [{ label: "Poli", nilai: f.poli || "—" }] : []),
        ...(f.unit !== "Rawat Jalan" ? [{ label: "Ruangan", nilai: f.ruanganNama ? `${f.ruanganNama}${f.kelasKamar ? ` · ${RIKELAS_LABEL[f.kelasKamar] ?? f.kelasKamar}` : ""}` : "Ditentukan kemudian" }] : []),
        ...(f.unit === "Rawat Inap" ? [{ label: "Bed", nilai: f.bedNama ? `Bed ${f.bedNama} (direservasi)` : "Belum direservasi" }] : []),
        ...(f.unit === "IGD" ? [{ label: "Triase", nilai: triaseLabel(f.triase) || "Ditentukan perawat IGD" }] : []),
        { label: "DPJP", nilai: f.dpjpNama || "Ditetapkan kemudian" },
        ...(f.paketNama ? [{ label: "Paket", nilai: f.paketNama }] : []),
        ...(f.keluhan.trim() ? [{ label: "Keluhan", nilai: f.keluhan.trim() }] : []),
      ],
    });
    kelompok.push({
      judul: "Penjamin",
      langkah: "penjamin",
      baris: [
        { label: "Jenis", nilai: optOf(penjamin.jenis).label },
        ...(bpjs && peserta
          ? [
              { label: "Peserta", nilai: peserta.nama },
              { label: "No. kartu", nilai: groupDigits(peserta.noKartu) },
              { label: "Hak kelas", nilai: `${peserta.jenis} · ${peserta.kelas}` },
              { label: "Status", nilai: peserta.status === "Aktif" ? "Peserta aktif" : "Tidak aktif" },
            ]
          : []),
        ...(penjamin.jenis === "asuransi" ? [{ label: "Asuransi", nilai: penjamin.nama || "—" }, { label: "No. polis", nilai: penjamin.noPolis || "—" }] : []),
        ...(penjamin.jenis === "bpjs-naker" ? [{ label: "No. KPJ", nilai: penjamin.kpj || "—" }] : []),
      ],
    });
    if (perluRujukan) {
      kelompok.push({
        judul: "Rujukan",
        langkah: "rujukan",
        baris: [
          { label: "Sumber", nilai: SUMBER_LABEL[rujukan.source] },
          { label: "No. rujukan", nilai: rujukan.noRujukan || "—" },
          { label: "Diagnosa", nilai: rujukan.diagnosa ? `${rujukan.diagnosa.code} · ${rujukan.diagnosa.name}` : "—" },
        ],
      });
    }
  }

  const saran: SaranDiagnosa[] = [];
  if (rujukan.diagnosa) saran.push({ opsi: rujukan.diagnosa, sumber: "rujukan" });
  if (spri?.diagKode && spri.diagKode !== rujukan.diagnosa?.code) {
    saran.push({ opsi: { code: spri.diagKode, name: spri.diagNama || getIcdName(spri.diagKode) }, sumber: "SPRI" });
  }

  const jumlahGalat = kini === "kunjungan" ? Object.keys(galatK).length : kini === "sep" ? Object.keys(galatS).length : 0;
  const labelKirim = adaSep ? "Daftarkan & terbitkan SEP" : "Daftarkan kunjungan";
  const usia = Number.isFinite(patient.age) ? `${patient.age} th` : "";
  const alergi = patient.alergi?.filter(Boolean) ?? [];

  return (
    <>
      <Dialog open={!cetak} onOpenChange={(o) => { if (!o) tutup(); }}>
        <DialogContent
          data-accent="emerald"
          showCloseButton={!mengirim}
          onEscapeKeyDown={(e) => { if (mengirim) e.preventDefault(); }}
          onInteractOutside={(e) => e.preventDefault()}
          className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
        >
          <DialogHeader className="gap-2 border-b border-slate-100 px-5 pt-5 pb-3 text-left">
            <DialogTitle className="text-base">{hasil ? "Kunjungan terdaftar" : "Daftarkan kunjungan"}</DialogTitle>
            <DialogDescription className="text-xs">
              {patient.name} · <span className="tabular-nums">No. RM {patient.noRM}</span>
              {usia && ` · ${usia}`} · {patient.gender === "P" ? "Perempuan" : "Laki-laki"}
            </DialogDescription>
            <div className="flex flex-wrap items-center gap-1.5">
              <BadgeNada tone="slate">Jaminan RM: {PENJAMIN_CFG[patient.penjamin.tipe]?.label ?? patient.penjamin.tipe}</BadgeNada>
              {alergi.length > 0 && <BadgeNada tone="rose" titik>Alergi: {alergi.join(", ")}</BadgeNada>}
              {spri?.noReferensi && <BadgeNada tone="emerald">SPRI <span className="tabular-nums">{spri.noReferensi}</span></BadgeNada>}
            </div>
            {!hasil && (
              <nav aria-label="Langkah pendaftaran">
                <ol className="flex flex-wrap items-center gap-1.5 pt-1">
                  {langkah.map((l, n) => {
                    const selesai = n < i;
                    const aktif = n === i;
                    const isi = (
                      <>
                        {selesai ? <Check aria-hidden="true" className="size-3" /> : <span aria-hidden="true" className="tabular-nums">{n + 1}</span>}
                        {LANGKAH_LABEL[l]}
                        {selesai && <span className="sr-only"> (selesai)</span>}
                      </>
                    );
                    const kelas = cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]",
                      aktif ? "bg-emerald-600 font-medium text-white" : selesai ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600",
                    );
                    return (
                      <li key={l} aria-current={aktif ? "step" : undefined} className="flex items-center gap-1.5">
                        {n > 0 && <span aria-hidden="true" className="h-px w-3 bg-slate-300" />}
                        {selesai && !mengirim ? (
                          <button type="button" onClick={() => keLangkah(l)} className={cn(kelas, SENTUH, "transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600")}>
                            {isi}
                          </button>
                        ) : (
                          <span className={kelas}>{isi}</span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>
            )}
          </DialogHeader>

          <div className="@container relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/60">
            <div className={cn("grid items-start gap-4 px-5 py-4", !hasil && "@4xl:grid-cols-[minmax(0,1fr)_16rem]")}>
              <div className="@container min-w-0">
                <h3 ref={judulRef} tabIndex={-1} className={cn("mb-3 text-sm font-semibold text-slate-900 outline-none", hasil && "sr-only")}>
                  {hasil ? "Hasil pendaftaran" : LANGKAH_LABEL[kini]}
                  {!hasil && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
                      · langkah {i + 1} dari {langkah.length}
                    </span>
                  )}
                </h3>

                {hasil ? (
                  <HasilDaftar hasil={hasil} kodebooking={kodebooking} onCetak={() => setCetak(true)} onSelesai={onClose} />
                ) : (
                  <>
                    {tolak && (
                      <Catatan
                        nada="amber"
                        ikon={TriangleAlert}
                        peran="alert"
                        className="mb-3"
                        judul={`SEP ditolak BPJS · kode ${tolak.code}`}
                        aksi={
                          <div className="flex shrink-0 flex-col gap-1">
                            <Button type="button" size="xs" variant="outline" onClick={() => kirim(true)} disabled={mengirim} className={cn(SENTUH, "bg-white")}>
                              Daftarkan tanpa SEP
                            </Button>
                            <Button type="button" size="xs" variant="ghost" onClick={() => setTolak(null)} disabled={mengirim} className={SENTUH}>
                              Perbaiki dulu
                            </Button>
                          </div>
                        }
                      >
                        {tolak.message}
                        {tolak.field && MEDAN_TOLAK[tolak.field] && <> — periksa <span className="font-semibold">{MEDAN_TOLAK[tolak.field].label}</span>.</>}{" "}
                        &ldquo;Daftarkan tanpa SEP&rdquo; tetap membuat kunjungan; SEP diterbitkan nanti.
                      </Catatan>
                    )}

                    {galatKirim && (
                      <Catatan
                        nada="rose"
                        ikon={TriangleAlert}
                        peran="alert"
                        className="mb-3"
                        judul="Gagal mendaftarkan"
                        aksi={
                          isDb && (
                            <Button type="button" size="xs" variant="outline" onClick={() => kirim()} disabled={mengirim} className={cn(SENTUH, "shrink-0 bg-white")}>
                              <RotateCcw aria-hidden="true" />
                              Coba lagi
                            </Button>
                          )
                        }
                      >
                        {galatKirim}
                      </Catatan>
                    )}

                    {kini === "kunjungan" && (
                      <LangkahKunjungan
                        b={b}
                        form={form}
                        ubah={ubah}
                        galat={galatK}
                        spri={spri}
                        unitTerkunci={!!spri && initial?.unit === "Rawat Inap"}
                      />
                    )}

                    {kini === "penjamin" && (
                      <LangkahPenjamin
                        b={b}
                        patient={patient}
                        unit={form.unit}
                        penjamin={penjamin}
                        jenisAwal={jenisAwal}
                        onJenis={gantiJenis}
                        ubah={(patch) => setPenjamin((p) => ({ ...p, ...patch }))}
                        peserta={peserta}
                        onPeserta={onPeserta}
                        prefilledNoKartu={noKartuPenuh}
                        kartuRef={kartuRef}
                        namaRef={namaRef}
                        galat={galatP}
                        pesanPeserta={pesanPeserta}
                        onPesanPesertaClear={() => setPesanPeserta(null)}
                        terbitSep={terbitSep}
                        onTerbitSep={setTerbitSep}
                      />
                    )}

                    {kini === "rujukan" && (
                      <div className="flex flex-col gap-3">
                        {coba.rujukan && !rujukanLengkap(rujukan) && (
                          <Catatan nada="rose" peran="alert">Pilih rujukan dan diagnosanya dulu sebelum lanjut.</Catatan>
                        )}
                        <StepRujukan
                          patientId={patient.id}
                          noBpjs={peserta?.noKartu || noKartuPenuh || patient.penjamin.nomor || "—"}
                          rujukan={rujukan}
                          setRujukan={setRujukan}
                        />
                      </div>
                    )}

                    {kini === "sep" && (
                      <DenganDpjp>
                        {(dpjp, dpjpGalat) => (
                          <IsianSepBaru
                            b={`${b}s`}
                            unit={form.unit}
                            draft={draft}
                            set={setSep}
                            galat={galatS}
                            diag={diag}
                            onDiag={ubahDiag}
                            saran={saran}
                            dpjp={dpjp}
                            dpjpGalat={dpjpGalat}
                            rujukanRingkas={perluRujukan ? { noRujukan: rujukan.noRujukan, sumber: SUMBER_LABEL[rujukan.source] } : null}
                            onGantiRujukan={perluRujukan ? () => keLangkah("rujukan") : undefined}
                            patientId={patient.id}
                            noRM={patient.noRM}
                            kunjunganId=""
                            onPickSkdp={(p) => {
                              if (!p) {
                                setSep("skdpNoSurat", "");
                                return;
                              }
                              setDraft((d) => ({
                                ...d,
                                skdpNoSurat: p.noReferensi ?? "",
                                skdpKodeDPJP: p.kodeDokter ?? d.skdpKodeDPJP,
                                ...(p.source === "kontrol" ? { ppkRujukan: d.ppkPelayanan, asalRujukan: "2" as const } : {}),
                              }));
                              if (p.diagAwalKode && !diag) ubahDiag({ code: p.diagAwalKode, name: p.diagAwalNama || getIcdName(p.diagAwalKode) });
                            }}
                          />
                        )}
                      </DenganDpjp>
                    )}

                    {kini === "periksa" &&
                      (adaSep ? (
                        <DenganDpjp>
                          {(dpjp) => (
                            <LangkahPeriksa
                              b={b}
                              demo={!isDb}
                              kelompok={kelompok}
                              onUbah={(l) => keLangkah(l)}
                              kelas={kelasBeda ? { hak: hakRI, kamar: form.kelasKamar, value: kelasKep, onChange: setKelasKep, galat: galatKelas } : null}
                              sep={{
                                terbit: true,
                                draft: draftEff,
                                grup: ringkasanSep(draftEff, form.unit, {
                                  diag,
                                  namaDpjp: draft.dpjpLayan ? namaDpjp(dpjp, draft.dpjpLayan) : "",
                                  noRujukan: rujukan.noRujukan,
                                  sumberRujukan: SUMBER_LABEL[rujukan.source],
                                }),
                              }}
                            />
                          )}
                        </DenganDpjp>
                      ) : (
                        <LangkahPeriksa
                          b={b}
                          demo={!isDb}
                          kelompok={kelompok}
                          onUbah={(l) => keLangkah(l)}
                          kelas={kelasBeda ? { hak: hakRI, kamar: form.kelasKamar, value: kelasKep, onChange: setKelasKep, galat: galatKelas } : null}
                          sep={bpjs ? { terbit: false, draft: draftEff, grup: [] } : null}
                        />
                      ))}
                  </>
                )}
              </div>

              {!hasil && (
                <aside aria-label="Ringkasan pendaftaran" className="hidden @4xl:block @4xl:sticky @4xl:top-0">
                  <RingkasanDaftar baris={baris} bisaKe={(l) => langkah.indexOf(l) >= 0 && langkah.indexOf(l) < i && !mengirim} onKe={(l) => keLangkah(l)} />
                </aside>
              )}
            </div>
          </div>

          {!hasil && (
            <DialogFooter className="flex-row flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3 sm:justify-between">
              {tanyaBuang ? (
                <div role="alert" className="flex w-full flex-wrap items-center gap-2">
                  <p className="min-w-0 flex-1 text-xs font-medium text-amber-900">Buang isian pendaftaran ini? Data yang sudah diisi akan hilang.</p>
                  <div className="flex items-center gap-1.5">
                    <Button type="button" size="xs" variant="outline" onClick={() => setTanyaBuang(false)} className={cn(SENTUH, "bg-white")} autoFocus>
                      Lanjut mengisi
                    </Button>
                    <Button type="button" size="xs" variant="ghost" onClick={onClose} className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")}>
                      Buang & tutup
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="min-w-0 flex-1 text-[11px] text-muted-foreground">
                    {jumlahGalat > 0 ? (
                      <span className="font-medium text-rose-700">{jumlahGalat} isian perlu diperbaiki</span>
                    ) : kini === "periksa" ? (
                      "Periksa sekali lagi — data dikirim ke server saat ditekan."
                    ) : (
                      `Langkah ${i + 1} dari ${langkah.length}`
                    )}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {i > 0 ? (
                      <Button type="button" variant="ghost" size="xs" onClick={kembali} disabled={mengirim} className={SENTUH}>
                        <ArrowLeft aria-hidden="true" />
                        Kembali
                      </Button>
                    ) : (
                      <Button type="button" variant="ghost" size="xs" onClick={tutup} disabled={mengirim} className={SENTUH}>
                        Batal
                      </Button>
                    )}
                    {kini === "periksa" ? (
                      <Button type="button" size="xs" onClick={() => kirim()} disabled={mengirim} className={SENTUH}>
                        {mengirim ? <Spinner /> : <CalendarPlus aria-hidden="true" />}
                        {mengirim ? "Mendaftarkan…" : labelKirim}
                      </Button>
                    ) : (
                      <Button type="button" size="xs" onClick={lanjut} className={SENTUH}>
                        Lanjut
                        <ArrowRight aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {cetak && hasil && <SepPrintModal kunjungan={hasil} onClose={() => setCetak(false)} />}
    </>
  );
}
