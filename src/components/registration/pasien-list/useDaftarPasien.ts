import { useCallback, useEffect, useMemo, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import type { Ambil } from "@/hooks/useMuat";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { getPatientRingkasan, type PatientRingkasanDTO } from "@/lib/api/patients";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { toast } from "@/lib/ui/toastStore";
import { SARINGAN_AWAL, kunciDaftar, muatDaftar, muatLanjutan, type DaftarPasien, type SaringanPasien } from "./daftarPasien";
import { jenisCari } from "./pasienListShared";

const BASI_MS = 60_000;
const TUNDA_CARI = 300;
const LAYAR = "pasien";

const cariDari = (kata: string, tadi = "") => {
  const jenis = jenisCari(kata);
  return { jenis, q: jenis === "angka" ? tadi : kata };
};

const ingatanSaringan = makeIngatan<SaringanPasien>({ maks: 1 });
const ingatanDaftar = makeIngatan<DaftarPasien>({ maks: 1 });
const ingatanRingkasan = makeIngatan<PatientRingkasanDTO>({ maks: 1 });

export function useDaftarPasien() {
  const [saringan, setSaringan] = useNilaiIngat(ingatanSaringan, LAYAR, SARINGAN_AWAL);
  const { penjamin, saring, urut } = saringan;
  const kata = saringan.kata.trim();
  const [{ jenis, q }, setCari] = useState(() => cariDari(kata));
  const [menambah, setMenambah] = useState(false);

  const cariSekarang = useCallback(() => setCari((tadi) => cariDari(kata, tadi.q)), [kata]);

  useEffect(() => {
    const tunda = window.setTimeout(cariSekarang, kata ? TUNDA_CARI : 0);
    return () => window.clearTimeout(tunda);
  }, [kata, cariSekarang]);

  const dicari = useMemo(() => ({ penjamin, saring, urut, kata: q }), [penjamin, saring, urut, q]);
  const ambil = useCallback<Ambil<DaftarPasien>>((signal, lama) => muatDaftar(dicari, lama, signal), [dicari]);

  const { data: daftar, terkini, galat, memuat, muat, ganti } = useMuatIngat(ingatanDaftar, LAYAR, ambil);
  const { data: ringkasan, muat: muatRingkasan } = useMuatIngat(ingatanRingkasan, LAYAR, getPatientRingkasan);

  const muatSemua = useCallback(() => void Promise.all([muat(), muatRingkasan()]), [muat, muatRingkasan]);

  useEffect(() => {
    const saatTerlihat = () => {
      const waktu = terkini.current?.waktu;
      if (document.visibilityState === "visible" && waktu && Date.now() - waktu > BASI_MS) muatSemua();
    };
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => document.removeEventListener("visibilitychange", saatTerlihat);
  }, [terkini, muatSemua]);

  const sesuai = daftar?.kunci === kunciDaftar(dicari);

  async function muatLagi(): Promise<void> {
    const dasar = terkini.current;
    if (!dasar?.cursor || menambah || memuat || !sesuai) return;
    setMenambah(true);
    try {
      const lanjutan = await muatLanjutan(dicari, dasar);
      if (terkini.current === dasar) ganti(lanjutan);
    } catch (e) {
      toast.error("Gagal memuat pasien berikutnya", pesanGalat(e));
    } finally {
      setMenambah(false);
    }
  }

  return {
    saringan,
    ubah: (patch: Partial<SaringanPasien>) => setSaringan((lama) => ({ ...lama, ...patch })),
    q,
    jenis,
    cariSekarang,
    daftar,
    ringkasan,
    galat,
    memuat,
    sesuai,
    mencari: !sesuai && (memuat || galat === null),
    muatSemua,
    muatLagi,
    menambah,
  };
}

export type DaftarPasienDimuat = ReturnType<typeof useDaftarPasien>;
