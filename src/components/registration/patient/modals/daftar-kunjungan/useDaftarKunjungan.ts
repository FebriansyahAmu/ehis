import { useEffect, useId, useMemo, useRef, useState } from "react";
import { bacaGalatKirim, type Tolak } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/isianSep";
import { MEDAN_TOLAK } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/terbitSepTypes";
import { useCatatDraf } from "@/hooks/useCatatDraf";
import { registerKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatientNoKartu } from "@/lib/api/patients";
import { kabarkanIsianDitahan } from "@/lib/draf/kabarkanDraf";
import { toast } from "@/lib/ui/toastStore";
import type { LangkahDaftar } from "./config";
import { buildRegisterInput } from "./daftarKunjunganApi";
import {
  DRAF_DAFTAR, galatLangkah, isianAwal, jagaKelas, potret, pulihkan, turunkan, turunkanSep,
  type IsianDaftar, type KonteksDaftar,
} from "./isianDaftar";
import { useLangkah, type TujuanFokus } from "./useLangkah";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PASIEN_CONTOH = "Pasien contoh tidak bisa didaftarkan ke server. Gunakan pasien hasil pendaftaran.";
const GAGAL_KIRIM = "Gagal mendaftarkan kunjungan. Periksa koneksi lalu coba lagi.";

function useNoKartuPenuh(patientId: string, isDb: boolean): string | undefined {
  const [noKartu, setNoKartu] = useState<string>();

  useEffect(() => {
    if (!isDb) return;
    const kontrol = new AbortController();
    getPatientNoKartu(patientId, kontrol.signal)
      .then((hasil) => setNoKartu(hasil.noKartu || undefined))
      .catch(() => undefined);
    return () => kontrol.abort();
  }, [patientId, isDb]);

  return noKartu;
}

function kabarkanHasil({ sepError, statusAntrean, sep, noKunjungan }: KunjunganDTO, pesan?: string) {
  if (sepError) return toast.error("SEP belum terbit", `${sepError.message}. Kunjungan tetap terdaftar.`);
  const judul = statusAntrean === "Booked" ? "Booking tersimpan" : (pesan ?? "Kunjungan terdaftar");
  return toast.success(judul, sep?.noSep ? `SEP ${sep.noSep} terbit` : `No. ${noKunjungan}`);
}

function bacaLanjutan(subjek: string, konteks: KonteksDaftar) {
  const draf = DRAF_DAFTAR.baca(subjek);
  return draf && { ...pulihkan(draf, konteks), pada: draf.pada };
}

export function useDaftarKunjungan({
  subjek, onClose, onRegistered, ...konteks
}: KonteksDaftar & {
  subjek: string;
  onClose: () => void;
  onRegistered?: (kunjungan: KunjunganDTO) => void;
}) {
  const { patient, kodebooking } = konteks;
  const b = useId();
  const isDb = UUID_RE.test(patient.id);
  const noKartuPenuh = useNoKartuPenuh(patient.id, isDb);

  const [dasar, setDasar] = useState(() => isianAwal(konteks));
  const [lanjutan, setLanjutan] = useState(() => bacaLanjutan(subjek, konteks));
  const [isian, setIsian] = useState(lanjutan?.isian ?? dasar);
  const [coba, setCoba] = useState<Partial<Record<LangkahDaftar, boolean>>>({});
  const [mengirim, setMengirim] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [tolak, setTolak] = useState<Tolak | null>(null);
  const [hasil, setHasil] = useState<KunjunganDTO | null>(null);
  const [tanyaBuang, setTanyaBuang] = useState(false);

  const turunan = useMemo(() => turunkan(isian), [isian]);
  const nav = useLangkah(turunan.langkah, lanjutan?.langkah ?? "kunjungan");
  const kartuRef = useRef<HTMLInputElement>(null);
  const namaRef = useRef<HTMLInputElement>(null);
  const { kini, posisi } = nav;

  const kotor = posisi > 0 || potret(isian) !== potret(dasar);
  const draf = useMemo(() => ({ isian, langkah: kini, kodebooking }), [isian, kini, kodebooking]);
  useCatatDraf(DRAF_DAFTAR, subjek, draf, hasil ? "belum-siap" : kotor ? "berubah" : "tetap");

  const ubah = (kerjakan: (lama: IsianDaftar) => IsianDaftar) => setIsian((lama) => jagaKelas(lama, kerjakan(lama)));

  function keLangkah(l: LangkahDaftar, tujuan?: TujuanFokus) {
    setGalat(null);
    nav.keLangkah(l, tujuan);
  }

  function tujuanMedan(l: LangkahDaftar, medan: string): TujuanFokus {
    if (l === "rujukan") return nav.judulRef;
    if (l === "penjamin") return medan === "kartu" ? kartuRef : namaRef;
    return `${b}${l === "sep" ? "s" : ""}-${medan}`;
  }

  function terhalang(l: LangkahDaftar): boolean {
    const [medan] = galatLangkah(l, isian, konteks);
    if (!medan) return false;
    setCoba((c) => ({ ...c, [l]: true }));
    if (l === kini) nav.fokus(tujuanMedan(l, medan));
    else nav.keLangkah(l, tujuanMedan(l, medan));
    return true;
  }

  function lanjut() {
    if (nav.beralih()) return;
    setGalat(null);
    if (terhalang(kini)) return;
    if (turunan.langkah[posisi + 1] === "sep") ubah(turunkanSep);
    nav.pindah(posisi + 1);
  }

  function kembali() {
    if (nav.beralih()) return;
    setGalat(null);
    nav.pindah(Math.max(posisi - 1, 0));
  }

  async function kirim(tanpaSep = false) {
    if (mengirim) return;
    setGalat(null);
    if (!isDb) return setGalat(PASIEN_CONTOH);
    const diperiksa = turunan.langkah.filter((l) => !(tanpaSep && l === "sep"));
    if (diperiksa.some(terhalang)) return;
    setMengirim(true);
    const { bpjs, adaSep, perluRujukan, kelasBeda } = turunan;
    const titipan = kelasBeda ? isian.kelas : null;
    try {
      const { kunjungan, message } = await registerKunjungan(
        buildRegisterInput({
          patientId: patient.id,
          kodebooking,
          form: isian.form,
          penjamin: isian.penjamin,
          rujukan: isian.rujukan,
          sepDraft: isian.sep,
          issueSep: adaSep,
          needsRujukan: perluRujukan,
          noKartu: bpjs ? isian.peserta?.noKartu : undefined,
          forceSep: tanpaSep,
          titipan: titipan?.titipan,
          titipanAlasan: titipan?.titipan ? titipan.alasan?.trim() : undefined,
        }),
      );
      DRAF_DAFTAR.buang(subjek);
      kabarkanHasil(kunjungan, message);
      setTolak(null);
      setHasil(kunjungan);
      nav.fokus(nav.judulRef);
      onRegistered?.(kunjungan);
    } catch (e) {
      const { tolak: ditolak, pesan } = bacaGalatKirim(e, GAGAL_KIRIM);
      if (!ditolak) return setGalat(pesan);
      setTolak(ditolak);
      toast.error("SEP ditolak BPJS", ditolak.message);
      const medan = ditolak.field && MEDAN_TOLAK[ditolak.field]?.medan;
      keLangkah("sep", medan && tujuanMedan("sep", medan));
    } finally {
      setMengirim(false);
    }
  }

  function tutup() {
    if (mengirim) return;
    if (!hasil && kotor) kabarkanIsianDitahan();
    onClose();
  }

  function buangIsian() {
    DRAF_DAFTAR.buang(subjek);
    onClose();
  }

  function mulaiUlang() {
    DRAF_DAFTAR.buang(subjek);
    const awal = isianAwal(konteks);
    setDasar(awal);
    setIsian(awal);
    setLanjutan(null);
    setCoba({});
    setGalat(null);
    setTolak(null);
    nav.pindah(0);
  }

  return {
    b,
    isDb,
    konteks,
    noKartuPenuh,
    isian,
    ubah,
    turunan,
    nav,
    kartuRef,
    namaRef,
    coba,
    jumlahGalat: coba[kini] ? galatLangkah(kini, isian, konteks).length : 0,
    keLangkah,
    lanjut,
    kembali,
    kirim,
    mengirim,
    galat,
    tolak,
    lupakanTolak: () => setTolak(null),
    hasil,
    dilanjutkanDari: lanjutan?.pada ?? null,
    tanyaBuang,
    batal: () => (kotor ? setTanyaBuang(true) : onClose()),
    lanjutMengisi: () => setTanyaBuang(false),
    buangIsian,
    mulaiUlang,
    tutup,
  };
}

export type Pendaftaran = ReturnType<typeof useDaftarKunjungan>;
