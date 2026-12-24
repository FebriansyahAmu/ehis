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
// • Transisi langkah (framer-motion): isi bergeser + memudar searah alur (maju dari kanan, kembali
//   dari kiri), penanda langkah aktif meluncur, tinggi dialog tetap agar tak melompat antar langkah.
//   MotionConfig reducedMotion="user" → pengguna "kurangi gerak" hanya mendapat pudar, tanpa geser.
// Props tetap sama dengan modal lama (PatientDashboard tak perlu berubah selain `initial`).

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  type Variants,
} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import {
  IsianSepBaru,
  type SetSep,
} from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/IsianSepBaru";
import {
  MEDAN_TOLAK,
  URUTAN_MEDAN,
  ringkasanSep,
  validasiSep,
  type GalatSep,
} from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/terbitSepTypes";
import type { PenjaminType } from "@/components/registration/kunjungan/Tabs/penjamin/penjaminConfig";
import {
  namaDpjp,
  useDpjpBpjs,
} from "@/components/registration/kunjungan/Tabs/updateSep/PilihDpjp";
import {
  getIcdName,
  type IcdOption,
} from "@/components/registration/kunjungan/Tabs/rujukan/rujukanTypes";
import type { SaranDiagnosa } from "@/components/registration/kunjungan/Tabs/rujukan/PilihDiagnosa";
import {
  BLANK_DRAFT,
  type BpjsData,
  type SepDraft,
} from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import { useSessionOptional } from "@/contexts/SessionContext";
import type { PatientMaster, TipePenjamin } from "@/lib/data";
import { registerKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatientNoKartu } from "@/lib/api/patients";
import { ApiError } from "@/lib/api/client";
import { halanganDaftar } from "@/lib/pasien/kelengkapan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { CatatanKelengkapan } from "../CatatanKelengkapan";
import { PENJAMIN_CFG } from "../config";
import type { BatasDaftar } from "../batasDaftar";
import { SepPrintModal } from "./daftar-kunjungan/SepCetak";
import { asalRujukan, buildRegisterInput } from "./daftar-kunjungan/daftarKunjunganApi";
import { fokusIsian } from "./daftar-kunjungan/daftarShared";
import { LangkahKunjungan } from "./daftar-kunjungan/LangkahKunjungan";
import { LangkahPenjamin } from "./daftar-kunjungan/LangkahPenjamin";
import { StepRujukan } from "./daftar-kunjungan/StepRujukan";
import { LangkahPeriksa } from "./daftar-kunjungan/LangkahPeriksa";
import { PenandaLangkah } from "./daftar-kunjungan/PenandaLangkah";
import { RingkasanDaftar } from "./daftar-kunjungan/RingkasanDaftar";
import { HasilDaftar } from "./daftar-kunjungan/HasilDaftar";
import { mendatang, waktuPertama } from "./daftar-kunjungan/tanggalBooking";
import {
  URUTAN_KUNJUNGAN,
  dpjpWajib,
  ringkasDaftar,
  rujukanLengkap,
  susunPeriksa,
  validasiKelas,
  validasiKunjungan,
  validasiPenjamin,
  type GalatKunjungan,
  type GalatPenjamin,
} from "./daftar-kunjungan/validasiDaftar";
import {
  CARA_MASUK,
  HAK_TO_RIKELAS,
  LANGKAH_LABEL,
  SUMBER_RUJUKAN_LABEL,
  UNIT_API,
  isBpjs,
  type KelasDecision,
  type KunjunganForm,
  type LangkahDaftar,
  type PenjaminForm,
  type RujukanPick,
  type SpriDpjpHint,
} from "./daftar-kunjungan/config";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PPK_RS = "0107R001";
const KLS_KODE: Record<string, "1" | "2" | "3"> = {
  "Kelas I": "1",
  "Kelas II": "2",
  "Kelas III": "3",
};

type Tolak = { code: string; message: string; field?: string };

// Isi langkah: masuk bergeser 24px searah alur + memudar (ease-out lembut), keluar lebih singkat ke arah
// berlawanan. `custom` = arah (1 maju · -1 kembali) — diteruskan juga ke AnimatePresence agar isi yang
// sedang keluar memakai arah terbaru.
const GESER: Variants = {
  masuk: (arah: number) => ({ opacity: 0, x: arah * 24 }),
  tampil: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
  },
  keluar: (arah: number) => ({
    opacity: 0,
    x: arah * -16,
    transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
  }),
};
/** Selama transisi, Lanjut/Kembali diabaikan — klik ganda tak melompati langkah yang belum terlihat. */
const LAMA_TRANSISI = 420;

function jenisDariPasien(p: PatientMaster): PenjaminType {
  const t = p.penjamin.tipe;
  if (isBpjs(t)) return "bpjs-jkn";
  if (t === "Umum") return "umum";
  return /ketenagakerjaan|naker/i.test(p.penjamin.nama ?? "")
    ? "bpjs-naker"
    : "asuransi";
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
function DenganDpjp({
  children,
}: {
  children: (daftar: DpjpTersediaDTO[] | null, galat: boolean) => ReactNode;
}) {
  const { daftar, galat } = useDpjpBpjs();
  return <>{children(daftar, galat)}</>;
}

export function DaftarKunjunganModal({
  patient,
  onClose,
  kodebooking,
  onRegistered,
  initial,
  spriDpjp: spri,
  batas = { mulaiBesok: false },
  onLengkapi,
}: {
  patient: PatientMaster;
  onClose: () => void;
  kodebooking?: string;
  /** Sesudah kunjungan tersimpan → dasbor memuat ulang riwayat & jaminan. */
  onRegistered?: (kunjungan: KunjunganDTO) => void;
  /** Isian awal (mis. admisi dari SPRI → unit Rawat Inap). Default = Rawat Jalan. */
  initial?: Partial<KunjunganForm>;
  /** SPRI admisi RI → prefill SPRI & diagnosa SEP + peringatan DPJP berbeda. */
  spriDpjp?: SpriDpjpHint;
  batas?: BatasDaftar;
  onLengkapi?: () => void;
}) {
  const b = useId();
  const sesi = useSessionOptional();
  const isDb = UUID_RE.test(patient.id);

  // Tanggal & jam default LOKAL (jam dinding RS) — server mengubahnya ke instan via RS_TIMEZONE.
  const [form, setForm] = useState<KunjunganForm>(() => {
    const unit = initial?.unit ?? "Rawat Jalan";
    return {
      unit,
      ...waktuPertama(unit, batas.mulaiBesok),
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
  const ubah = (patch: Partial<KunjunganForm>) =>
    setForm((f) => ({ ...f, ...patch }));

  const [penjamin, setPenjamin] = useState<PenjaminForm>(() =>
    penjaminAwal(patient),
  );
  const jenisAwal = useMemo(() => jenisDariPasien(patient), [patient]);
  const [peserta, setPeserta] = useState<BpjsData | null>(null);
  const [terbitSep, setTerbitSep] = useState(true);
  const [rujukan, setRujukan] = useState<RujukanPick>({
    source: "masuk",
    noRujukan: "",
    diagnosa: null,
  });
  const [diag, setDiag] = useState<IcdOption | null>(
    spri?.diagKode
      ? {
          code: spri.diagKode,
          name: spri.diagNama || getIcdName(spri.diagKode),
        }
      : null,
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
      .then(({ noKartu }) => {
        if (noKartu) setNoKartuPenuh(noKartu);
      })
      .catch(() => {
        /* cadangan: nomor termasker dari DTO pasien */
      });
    return () => ac.abort();
  }, [patient.id, isDb]);

  // ── Turunan ──
  const bpjs = penjamin.jenis === "bpjs-jkn";
  const perluRujukan = bpjs && form.unit === "Rawat Jalan";
  const booking = mendatang(form);
  const adaSep = bpjs && terbitSep && !booking;
  const langkah = useMemo<LangkahDaftar[]>(
    () => [
      "kunjungan",
      "penjamin",
      ...(perluRujukan ? (["rujukan"] as const) : []),
      ...(adaSep ? (["sep"] as const) : []),
      "periksa",
    ],
    [perluRujukan, adaSep],
  );
  const [idx, setIdx] = useState(0);
  const [arah, setArah] = useState<1 | -1>(1);
  const i = Math.min(idx, langkah.length - 1);
  const kini = langkah[i];

  const hakRI = bpjs && penjamin.kelas ? HAK_TO_RIKELAS[penjamin.kelas] : "";
  const kelasBeda =
    form.unit === "Rawat Inap" &&
    !!hakRI &&
    !!form.kelasKamar &&
    hakRI !== form.kelasKamar;
  // Kamar / hak kelas berubah → keputusan kelas lama tidak berlaku lagi.
  const kunciKelas = `${hakRI}|${form.kelasKamar}`;
  const [kunciKelasLalu, setKunciKelasLalu] = useState(kunciKelas);
  if (kunciKelas !== kunciKelasLalu) {
    setKunciKelasLalu(kunciKelas);
    setKelasKep(null);
  }

  // ── Galat (tampil sesudah Lanjut) ──
  const [coba, setCoba] = useState<Partial<Record<LangkahDaftar, boolean>>>({});
  const wajibDpjp = dpjpWajib(form, kodebooking !== undefined);
  const dataKurang = !!patient.kelengkapan && halanganDaftar(UNIT_API[form.unit], patient.kelengkapan) !== null;
  const galatK: GalatKunjungan = coba.kunjungan
    ? validasiKunjungan(form, wajibDpjp)
    : {};
  const galatP: GalatPenjamin = coba.penjamin
    ? validasiPenjamin(penjamin, peserta)
    : {};
  const galatS: GalatSep = coba.sep ? validasiSep(draft, form.unit) : {};
  const galatKelas = coba.periksa
    ? validasiKelas(kelasBeda, kelasKep)
    : undefined;
  const [pesanPeserta, setPesanPeserta] = useState<string | null>(null);

  const alasanUnitTerkunci = kodebooking
    ? "Nomor antrean hanya berlaku untuk rawat jalan."
    : spri && initial?.unit === "Rawat Inap"
      ? "Admisi dari SPRI, unit rawat inap."
      : batas.alasanUnitTerkunci;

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
    // Isian langkah baru terpasang sesudah animasi keluar selesai → coba per frame (maks ~0,7 dtk).
    let raf = 0;
    let n = 0;
    const coba = () => {
      if (t === "judul") return judulRef.current?.focus();
      const el =
        t === "kartu"
          ? kartuRef.current
          : t === "asuransi"
            ? namaRef.current
            : document.getElementById(t);
      if (el?.isConnected) {
        if (t === "kartu" || t === "asuransi") el.focus();
        else fokusIsian(t);
        return;
      }
      if (++n < 40) raf = requestAnimationFrame(coba);
    };
    raf = requestAnimationFrame(coba);
    return () => cancelAnimationFrame(raf);
  }, [detak, i]);

  // Snapshot awal → deteksi isian berubah saat menutup.
  const awal = useRef<string | null>(null);
  const potret = () =>
    JSON.stringify({ form: { ...form, dokterPoliAda: undefined }, penjamin, peserta, rujukan, draft, diag, kelasKep });
  useEffect(() => {
    awal.current ??= potret();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Setter SEP + aturan turunan (sama dengan dialog Terbitkan SEP) ──
  const setSep: SetSep = (k, v) =>
    setDraft((d) => {
      const n = { ...d, [k]: v } as SepDraft;
      if (k === "naikKelas" && !v)
        Object.assign(n, {
          klsRawatNaik: "",
          pembiayaan: "",
          penanggungJawab: "",
        });
      if (k === "pembiayaan")
        n.penanggungJawab =
          v === "1"
            ? "Pribadi"
            : d.penanggungJawab === "Pribadi"
              ? ""
              : d.penanggungJawab;
      if (k === "tujuanKunj") {
        n.flagProcedure = v === "1" ? d.flagProcedure || "0" : "";
        n.kdPenunjang = v === "1" ? d.kdPenunjang : "";
        n.assesmentPel = v === "1" ? "" : d.assesmentPel;
      }
      if (k === "lakaLantas" && v === "0")
        Object.assign(n, {
          noLP: "",
          tglKejadian: "",
          keteranganLaka: "",
          suplesi: "0",
          noSepSuplesi: "",
        });
      if (k === "suplesi" && v === "0") n.noSepSuplesi = "";
      return n;
    });
  const ubahDiag = (v: IcdOption | null) => {
    setDiag(v);
    setDraft((d) => ({ ...d, diagAwal: v?.code ?? "" }));
  };

  // ── Penjamin ──
  const tipeDari = (j: PenjaminType, ps: BpjsData | null): TipePenjamin => {
    if (j === "bpjs-jkn")
      return ps
        ? ps.jenis === "PBI"
          ? "BPJS_PBI"
          : "BPJS_Non_PBI"
        : isBpjs(patient.penjamin.tipe)
          ? patient.penjamin.tipe
          : "BPJS_Non_PBI";
    if (j === "umum") return "Umum";
    if (j === "asuransi" && patient.penjamin.tipe === "Jamkesda")
      return "Jamkesda";
    return "Asuransi";
  };
  const gantiJenis = (j: PenjaminType) =>
    setPenjamin((p) => ({ ...p, jenis: j, tipe: tipeDari(j, peserta) }));
  const onPeserta = (r: BpjsData | null) => {
    setPeserta(r);
    setPesanPeserta(null);
    if (!r) return;
    const kls = KLS_KODE[r.kelas] ?? "2";
    setPenjamin((p) => ({ ...p, tipe: tipeDari("bpjs-jkn", r), kelas: kls }));
    setDraft((d) => ({
      ...d,
      noKartu: r.noKartu,
      namaPeserta: r.nama,
      klsRawatHak: kls,
      jenisPeserta: r.jenis,
    }));
  };

  // ── Navigasi ──
  const gulirRef = useRef<HTMLDivElement>(null);
  const beralihSampai = useRef(0);
  const sedangBeralih = () => performance.now() < beralihSampai.current;
  const pindah = (target: number) => {
    setArah(target >= i ? 1 : -1);
    setIdx(target);
    beralihSampai.current = performance.now() + LAMA_TRANSISI;
  };
  const keLangkah = (target: LangkahDaftar, fokus = "judul") => {
    const t = langkah.indexOf(target);
    if (t < 0) return;
    setGalatKirim(null);
    pindah(t);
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
      ...(ri
        ? {}
        : {
            naikKelas: false,
            klsRawatNaik: "",
            pembiayaan: "",
            penanggungJawab: "",
          }),
      ...(rj
        ? {
            noRujukan: rujukan.noRujukan,
            ...asalRujukan(rujukan, d),
          }
        : {
            noRujukan: "",
            asalRujukan: "2" as const,
            tglRujukan: form.tanggal,
            ppkRujukan: PPK_RS,
          }),
    }));
    if (
      rj &&
      rujukan.diagnosa &&
      (!diag || diag.code !== rujukan.diagnosa.code)
    )
      ubahDiag(rujukan.diagnosa);
  };

  const lanjut = () => {
    if (sedangBeralih()) return;
    setGalatKirim(null);
    if (kini === "kunjungan") {
      const g = validasiKunjungan(form, wajibDpjp);
      const pertama = dataKurang ? "kelengkapan" : URUTAN_KUNJUNGAN.find((m) => g[m]);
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
    pindah(i + 1);
    fokusNanti("judul");
  };

  const kembali = () => {
    if (sedangBeralih()) return;
    setGalatKirim(null);
    pindah(Math.max(i - 1, 0));
    fokusNanti("judul");
  };

  async function kirim(paksa = false) {
    if (mengirim) return;
    setGalatKirim(null);
    if (!isDb) {
      setGalatKirim(
        "Pasien contoh tidak bisa didaftarkan ke server — gunakan pasien hasil pendaftaran.",
      );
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
        kodebooking,
        form,
        penjamin,
        rujukan,
        sepDraft: { ...draft, diagAwal: diag?.code ?? "" },
        issueSep: adaSep,
        needsRujukan: perluRujukan,
        noKartu: bpjs ? peserta?.noKartu : undefined,
        forceSep: paksa,
        titipan: kelasBeda ? kelasKep?.titipan : undefined,
        titipanAlasan:
          kelasBeda && kelasKep?.titipan ? kelasKep.alasan?.trim() : undefined,
      });
      const { kunjungan, message } = await registerKunjungan(input, ac.signal);
      if (kunjungan.sepError)
        toast.error(
          "SEP belum terbit",
          `${kunjungan.sepError.message} — kunjungan tetap terdaftar.`,
        );
      else
        toast.success(
          kunjungan.statusAntrean === "Booked" ? "Booking tersimpan" : (message ?? "Kunjungan terdaftar"),
          kunjungan.sep?.noSep
            ? `SEP ${kunjungan.sep.noSep} terbit`
            : `No. ${kunjungan.noKunjungan}`,
        );
      setTolak(null);
      setTanyaBuang(false);
      setArah(1);
      setHasil(kunjungan);
      fokusNanti("judul");
      onRegistered?.(kunjungan);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (err instanceof ApiError) {
        const sr = (err.details as { sepReject?: Tolak } | undefined)
          ?.sepReject;
        if (sr) {
          setTolak(sr);
          toast.error("SEP ditolak BPJS", sr.message);
          const medan = sr.field ? MEDAN_TOLAK[sr.field]?.medan : undefined;
          keLangkah("sep", medan ? `${b}s-${medan}` : "judul");
          return;
        }
        const fe = err.fieldErrors();
        setGalatKirim(
          fe.length
            ? `${err.message}: ${fe.map((f) => f.message).join(", ")}`
            : err.message,
        );
      } else {
        setGalatKirim(
          "Gagal mendaftarkan kunjungan — periksa koneksi lalu coba lagi.",
        );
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
  const baris = ringkasDaftar({
    form,
    penjamin,
    peserta,
    rujukan,
    perluRujukan,
    bpjs,
    adaSep,
    booking,
  });
  const draftEff = { ...draft, diagAwal: diag?.code ?? "" };

  const kelompok =
    kini === "periksa"
      ? susunPeriksa({ form, penjamin, peserta, rujukan, perluRujukan, bpjs })
      : [];

  const saran: SaranDiagnosa[] = [];
  if (rujukan.diagnosa)
    saran.push({ opsi: rujukan.diagnosa, sumber: "rujukan" });
  if (spri?.diagKode && spri.diagKode !== rujukan.diagnosa?.code) {
    saran.push({
      opsi: {
        code: spri.diagKode,
        name: spri.diagNama || getIcdName(spri.diagKode),
      },
      sumber: "SPRI",
    });
  }

  const jumlahGalat =
    kini === "kunjungan"
      ? Object.keys(galatK).length
      : kini === "sep"
        ? Object.keys(galatS).length
        : 0;
  const labelKirim = adaSep
    ? "Daftarkan & terbitkan SEP"
    : booking
      ? "Simpan booking"
      : "Daftarkan kunjungan";
  const usia = Number.isFinite(patient.age) ? `${patient.age} th` : "";
  const alergi = patient.alergi?.filter(Boolean) ?? [];

  return (
    <>
      <Dialog
        open={!cetak}
        onOpenChange={(o) => {
          if (!o) tutup();
        }}
      >
        <DialogContent
          data-accent="emerald"
          showCloseButton={!mengirim}
          onEscapeKeyDown={(e) => {
            if (mengirim) e.preventDefault();
          }}
          onInteractOutside={(e) => e.preventDefault()}
          className={cn(
            "flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl",
            // Tinggi tetap selama wizard → dialog tak melompat/bergeser saat isi langkah berganti.
            !hasil && "h-[min(60rem,calc(100dvh-1.5rem))]",
          )}
        >
          <MotionConfig reducedMotion="user">
            <DialogHeader className="gap-2 border-b border-slate-100 px-5 pt-5 pb-3 text-left">
              <DialogTitle className="text-base text-slate-900">
                {!hasil ? "Daftarkan kunjungan" : hasil.statusAntrean === "Booked" ? "Booking tersimpan" : "Kunjungan terdaftar"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {patient.name} ·{" "}
                <span className="tabular-nums">No. RM {patient.noRM}</span>
                {usia && ` · ${usia}`} ·{" "}
                {patient.gender === "P" ? "Perempuan" : "Laki-laki"}
              </DialogDescription>
              <div className="flex flex-wrap items-center gap-1.5">
                <BadgeNada tone="slate">
                  Jaminan RM:{" "}
                  {PENJAMIN_CFG[patient.penjamin.tipe]?.label ??
                    patient.penjamin.tipe}
                </BadgeNada>
                {alergi.length > 0 && (
                  <BadgeNada tone="rose" titik>
                    Alergi: {alergi.join(", ")}
                  </BadgeNada>
                )}
                {spri?.noReferensi && (
                  <BadgeNada tone="emerald">
                    SPRI{" "}
                    <span className="tabular-nums">{spri.noReferensi}</span>
                  </BadgeNada>
                )}
              </div>
              {!hasil && (
                <PenandaLangkah
                  id={b}
                  langkah={langkah}
                  aktifIdx={i}
                  terkunci={mengirim}
                  onKe={(l) => keLangkah(l)}
                />
              )}
            </DialogHeader>

            <div
              ref={gulirRef}
              className="@container relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-slate-50/60"
            >
              <div
                className={cn(
                  "grid items-start gap-4 px-5 py-4",
                  !hasil && "@4xl:grid-cols-[minmax(0,1fr)_16rem]",
                )}
              >
                <div className="@container min-w-0">
                  {/* Judul tetap terpasang (target fokus tiap pindah langkah); hanya teksnya yang memudar. */}
                  <h3
                    ref={judulRef}
                    tabIndex={-1}
                    className={cn(
                      "mb-3 text-sm font-semibold text-slate-900 outline-none",
                      hasil && "sr-only",
                    )}
                  >
                    <motion.span
                      key={hasil ? "hasil" : kini}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.25, delay: 0.12 }}
                    >
                      {hasil ? "Hasil pendaftaran" : LANGKAH_LABEL[kini]}
                      {!hasil && (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
                          · langkah {i + 1} dari {langkah.length}
                        </span>
                      )}
                    </motion.span>
                  </h3>

                  <AnimatePresence
                    mode="wait"
                    initial={false}
                    custom={arah}
                    // Isi lama sudah hilang → langkah baru dimulai dari atas (lompatan gulir tak terlihat).
                    onExitComplete={() =>
                      gulirRef.current?.scrollTo({ top: 0 })
                    }
                  >
                    <motion.div
                      key={hasil ? "hasil" : kini}
                      custom={arah}
                      variants={GESER}
                      initial="masuk"
                      animate="tampil"
                      exit="keluar"
                    >
                      {hasil ? (
                        <HasilDaftar
                          hasil={hasil}
                          dokter={form.dpjpNama}
                          onCetak={() => setCetak(true)}
                          onSelesai={onClose}
                        />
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
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() => kirim(true)}
                                    disabled={mengirim}
                                    className={cn(SENTUH, "bg-white")}
                                  >
                                    Daftarkan tanpa SEP
                                  </Button>
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    onClick={() => setTolak(null)}
                                    disabled={mengirim}
                                    className={SENTUH}
                                  >
                                    Perbaiki dulu
                                  </Button>
                                </div>
                              }
                            >
                              {tolak.message}
                              {tolak.field && MEDAN_TOLAK[tolak.field] && (
                                <>
                                  {" "}
                                  — periksa{" "}
                                  <span className="font-semibold">
                                    {MEDAN_TOLAK[tolak.field].label}
                                  </span>
                                  .
                                </>
                              )}{" "}
                              &ldquo;Daftarkan tanpa SEP&rdquo; tetap membuat
                              kunjungan; SEP diterbitkan nanti.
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
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() => kirim()}
                                    disabled={mengirim}
                                    className={cn(SENTUH, "shrink-0 bg-white")}
                                  >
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
                            <div className="flex flex-col gap-3">
                              <CatatanKelengkapan
                                id={`${b}-kelengkapan`}
                                unit={[form.unit]}
                                kelengkapan={patient.kelengkapan}
                                ditolak={coba.kunjungan}
                                onLengkapi={onLengkapi}
                              />
                              <LangkahKunjungan
                                b={b}
                                form={form}
                                ubah={ubah}
                                galat={galatK}
                                spri={spri}
                                patientId={isDb ? patient.id : undefined}
                                patientNama={patient.name}
                                wajibDpjp={wajibDpjp}
                                alasanUnitTerkunci={alasanUnitTerkunci}
                                denganNomor={kodebooking !== undefined}
                                mulaiBesok={batas.mulaiBesok}
                              />
                            </div>
                          )}

                          {kini === "penjamin" && (
                            <LangkahPenjamin
                              b={b}
                              patient={patient}
                              unit={form.unit}
                              penjamin={penjamin}
                              jenisAwal={jenisAwal}
                              onJenis={gantiJenis}
                              ubah={(patch) =>
                                setPenjamin((p) => ({ ...p, ...patch }))
                              }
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
                              booking={booking}
                            />
                          )}

                          {kini === "rujukan" && (
                            <div className="flex flex-col gap-3">
                              {coba.rujukan && !rujukanLengkap(rujukan) && (
                                <Catatan nada="rose" peran="alert">
                                  Pilih rujukan dan diagnosanya dulu sebelum
                                  lanjut.
                                </Catatan>
                              )}
                              <StepRujukan
                                patientId={patient.id}
                                noBpjs={
                                  peserta?.noKartu ||
                                  noKartuPenuh ||
                                  patient.penjamin.nomor ||
                                  "—"
                                }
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
                                  rujukanRingkas={
                                    perluRujukan
                                      ? {
                                          noRujukan: rujukan.noRujukan,
                                          sumber:
                                            SUMBER_RUJUKAN_LABEL[
                                              rujukan.source
                                            ],
                                        }
                                      : null
                                  }
                                  onGantiRujukan={
                                    perluRujukan
                                      ? () => keLangkah("rujukan")
                                      : undefined
                                  }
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
                                      skdpKodeDPJP:
                                        p.kodeDokter ?? d.skdpKodeDPJP,
                                      ...(p.source === "kontrol"
                                        ? {
                                            ppkRujukan: d.ppkPelayanan,
                                            asalRujukan: "2" as const,
                                          }
                                        : {}),
                                    }));
                                    if (p.diagAwalKode && !diag)
                                      ubahDiag({
                                        code: p.diagAwalKode,
                                        name:
                                          p.diagAwalNama ||
                                          getIcdName(p.diagAwalKode),
                                      });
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
                                    booking={booking}
                                    demo={!isDb}
                                    kelompok={kelompok}
                                    onUbah={(l) => keLangkah(l)}
                                    kelas={
                                      kelasBeda
                                        ? {
                                            hak: hakRI,
                                            kamar: form.kelasKamar,
                                            value: kelasKep,
                                            onChange: setKelasKep,
                                            galat: galatKelas,
                                          }
                                        : null
                                    }
                                    sep={{
                                      terbit: true,
                                      draft: draftEff,
                                      grup: ringkasanSep(draftEff, form.unit, {
                                        diag,
                                        namaDpjp: draft.dpjpLayan
                                          ? namaDpjp(dpjp, draft.dpjpLayan)
                                          : "",
                                        noRujukan: rujukan.noRujukan,
                                        sumberRujukan:
                                          SUMBER_RUJUKAN_LABEL[rujukan.source],
                                      }),
                                    }}
                                  />
                                )}
                              </DenganDpjp>
                            ) : (
                              <LangkahPeriksa
                                b={b}
                                booking={booking}
                                demo={!isDb}
                                kelompok={kelompok}
                                onUbah={(l) => keLangkah(l)}
                                kelas={
                                  kelasBeda
                                    ? {
                                        hak: hakRI,
                                        kamar: form.kelasKamar,
                                        value: kelasKep,
                                        onChange: setKelasKep,
                                        galat: galatKelas,
                                      }
                                    : null
                                }
                                sep={
                                  bpjs
                                    ? {
                                        terbit: false,
                                        draft: draftEff,
                                        grup: [],
                                      }
                                    : null
                                }
                              />
                            ))}
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {!hasil && (
                  <aside
                    aria-label="Ringkasan pendaftaran"
                    className="hidden @4xl:block @4xl:sticky @4xl:top-0"
                  >
                    <RingkasanDaftar
                      baris={baris}
                      bisaKe={(l) =>
                        langkah.indexOf(l) >= 0 &&
                        langkah.indexOf(l) < i &&
                        !mengirim
                      }
                      onKe={(l) => keLangkah(l)}
                    />
                  </aside>
                )}
              </div>
            </div>

            {!hasil && (
              <DialogFooter className="flex-row flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-3 sm:justify-between">
                {tanyaBuang ? (
                  <div
                    role="alert"
                    className="flex w-full flex-wrap items-center gap-2"
                  >
                    <p className="min-w-0 flex-1 text-xs font-medium text-amber-900">
                      Buang isian pendaftaran ini? Data yang sudah diisi akan
                      hilang.
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => setTanyaBuang(false)}
                        className={cn(SENTUH, "bg-white")}
                        autoFocus
                      >
                        Lanjut mengisi
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={onClose}
                        className={cn(
                          SENTUH,
                          "text-rose-700 hover:bg-rose-50 hover:text-rose-800",
                        )}
                      >
                        Buang & tutup
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="min-w-0 flex-1 text-[11px] text-muted-foreground">
                      {jumlahGalat > 0 ? (
                        <span className="font-medium text-rose-700">
                          {jumlahGalat} isian perlu diperbaiki
                        </span>
                      ) : kini === "periksa" ? (
                        "Periksa sekali lagi — data dikirim ke server saat ditekan."
                      ) : (
                        `Langkah ${i + 1} dari ${langkah.length}`
                      )}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {i > 0 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={kembali}
                          disabled={mengirim}
                          className={SENTUH}
                        >
                          <ArrowLeft aria-hidden="true" />
                          Kembali
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={tutup}
                          disabled={mengirim}
                          className={SENTUH}
                        >
                          Batal
                        </Button>
                      )}
                      {kini === "periksa" ? (
                        <Button
                          type="button"
                          size="xs"
                          onClick={() => kirim()}
                          disabled={mengirim}
                          className={SENTUH}
                        >
                          {mengirim ? (
                            <Spinner />
                          ) : (
                            <CalendarPlus aria-hidden="true" />
                          )}
                          {mengirim ? "Mendaftarkan…" : labelKirim}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="xs"
                          onClick={lanjut}
                          className={SENTUH}
                        >
                          Lanjut
                          <ArrowRight aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </DialogFooter>
            )}
          </MotionConfig>
        </DialogContent>
      </Dialog>

      {cetak && hasil && (
        <SepPrintModal kunjungan={hasil} onClose={() => setCetak(false)} />
      )}
    </>
  );
}
