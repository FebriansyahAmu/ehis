import { useCallback, useEffect, useMemo, useState } from "react";
import { useDaftarHalaman } from "@/hooks/useDaftarHalaman";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { useSegarSaatTerlihat } from "@/hooks/useSegarSaatTerlihat";
import { getPatientRingkasan, type PatientRingkasanDTO } from "@/lib/api/patients";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { SARINGAN_AWAL, sumberPasien, type DaftarPasien, type SaringanPasien } from "./daftarPasien";
import { jenisCari } from "./pasienListShared";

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

  const cariSekarang = useCallback(() => setCari((tadi) => cariDari(kata, tadi.q)), [kata]);

  useEffect(() => {
    const tunda = window.setTimeout(cariSekarang, kata ? TUNDA_CARI : 0);
    return () => window.clearTimeout(tunda);
  }, [kata, cariSekarang]);

  const sumber = useMemo(() => sumberPasien({ penjamin, saring, urut, kata: q }), [penjamin, saring, urut, q]);
  const { terkini, muat, ...muatan } = useDaftarHalaman(ingatanDaftar, LAYAR, sumber);
  const { data: ringkasan, muat: muatRingkasan } = useMuatIngat(ingatanRingkasan, LAYAR, getPatientRingkasan);

  const muatSemua = useCallback(() => void Promise.all([muat(), muatRingkasan()]), [muat, muatRingkasan]);
  useSegarSaatTerlihat(terkini, muatSemua);

  return {
    ...muatan,
    saringan,
    ubah: (patch: Partial<SaringanPasien>) => setSaringan((lama) => ({ ...lama, ...patch })),
    q,
    jenis,
    cariSekarang,
    ringkasan,
    muatSemua,
  };
}

export type DaftarPasienDimuat = ReturnType<typeof useDaftarPasien>;
