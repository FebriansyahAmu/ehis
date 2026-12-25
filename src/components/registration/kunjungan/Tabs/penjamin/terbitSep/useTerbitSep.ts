import { useId, useMemo, useState } from "react";
import { useLangkah, type TujuanFokus } from "@/components/registration/patient/modals/daftar-kunjungan/useLangkah";
import { useCatatDraf } from "@/hooks/useCatatDraf";
import { changePenjamin, type KunjunganDTO } from "@/lib/api/kunjungan";
import { toast } from "@/lib/ui/toastStore";
import { buildChangePenjaminInput } from "../../sep/ubahPenjaminApi";
import { bacaGalatKirim, type IsianSep, type Tolak } from "./isianSep";
import {
  DRAF_SEP, galatLangkahSep, isianAwalSep, langkahSep, pulihkanSep, terapkanRujukan, unitSep, type KonteksSep,
} from "./isianTerbitSep";
import { MEDAN_TOLAK, type LangkahSep } from "./terbitSepTypes";

const GAGAL_KIRIM = "Gagal mengirim ke server. Periksa koneksi lalu coba lagi.";

export function useTerbitSep({ onTerbit, ...konteks }: KonteksSep & { onTerbit: (dto: KunjunganDTO) => void }) {
  const { kunjungan, peserta } = konteks;
  const b = useId();
  const unit = unitSep(kunjungan);
  const langkah = langkahSep(kunjungan);

  const [dasar] = useState(() => isianAwalSep(konteks));
  const [lanjutan] = useState(() => pulihkanSep(DRAF_SEP.baca(kunjungan.id), konteks));
  const [isian, setIsian] = useState(lanjutan?.isian ?? dasar);
  const nav = useLangkah(langkah, lanjutan?.langkah ?? langkah[0]);
  const { kini, posisi } = nav;

  const [coba, setCoba] = useState<Partial<Record<LangkahSep, boolean>>>({});
  const [mengirim, setMengirim] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [tolak, setTolak] = useState<Tolak | null>(null);

  const kotor = posisi > 0 || JSON.stringify(isian) !== JSON.stringify(dasar);
  const draf = useMemo(() => ({ peserta, isian, langkah: kini }), [peserta, isian, kini]);
  useCatatDraf(DRAF_SEP, kunjungan.id, draf, kotor ? "berubah" : "tetap");

  function keLangkah(l: LangkahSep, tujuan?: TujuanFokus) {
    setGalat(null);
    nav.keLangkah(l, tujuan);
  }

  function lanjut() {
    setGalat(null);
    const [medan] = galatLangkahSep(kini, isian, unit);
    if (medan) {
      setCoba((c) => ({ ...c, [kini]: true }));
      return nav.fokus(kini === "rujukan" ? nav.judulRef : `${b}-${medan}`);
    }
    if (kini === "rujukan") setIsian((lama) => terapkanRujukan(lama, kunjungan));
    nav.pindah(posisi + 1);
  }

  function kembali() {
    setGalat(null);
    nav.pindah(Math.max(posisi - 1, 0));
  }

  async function kirim(tanpaSep = false) {
    if (mengirim) return;
    setGalat(null);
    setMengirim(true);
    const perluRujukan = unit === "Rawat Jalan";
    try {
      const { kunjungan: hasil } = await changePenjamin(
        kunjungan.id,
        buildChangePenjaminInput({
          penjaminTipe: peserta.jenis === "PBI" ? "BPJS_PBI" : "BPJS_Non_PBI",
          issueSep: true,
          sepDraft: isian.sep,
          rujukan: perluRujukan ? isian.rujukan : null,
          needsRujukan: perluRujukan,
          noKartu: peserta.noKartu,
          forceSep: tanpaSep,
        }),
      );
      DRAF_SEP.buang(kunjungan.id);
      if (hasil.sepError) toast.error("SEP belum terbit", `${hasil.sepError.message}. Penjamin tetap diganti ke BPJS.`);
      else toast.success("SEP terbit", hasil.sep?.noSep ? `No. SEP ${hasil.sep.noSep}` : `Kunjungan ${hasil.noKunjungan}`);
      setTolak(null);
      onTerbit(hasil);
    } catch (e) {
      const { tolak: ditolak, pesan } = bacaGalatKirim(e, GAGAL_KIRIM);
      if (!ditolak) return setGalat(pesan);
      setTolak(ditolak);
      const medan = ditolak.field && MEDAN_TOLAK[ditolak.field]?.medan;
      keLangkah("sep", medan ? `${b}-${medan}` : undefined);
    } finally {
      setMengirim(false);
    }
  }

  return {
    b,
    konteks,
    unit,
    langkah,
    nav,
    isian,
    ubah: (kerjakan: (lama: IsianSep) => IsianSep) => setIsian(kerjakan),
    coba,
    jumlahGalat: coba[kini] ? galatLangkahSep(kini, isian, unit).length : 0,
    keLangkah,
    lanjut,
    kembali,
    kirim,
    mengirim,
    galat,
    tolak,
    lupakanTolak: () => setTolak(null),
  };
}

export type Penerbitan = ReturnType<typeof useTerbitSep>;
