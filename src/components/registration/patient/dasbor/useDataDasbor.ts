import { useCallback, useEffect, useMemo, useState } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { listPatientBilling } from "@/lib/api/billing/projection";
import { getDokter } from "@/lib/api/dokter";
import { listJadwalKontrolByPatient } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import { listKunjungan } from "@/lib/api/kunjungan";
import { getTree } from "@/lib/api/ruangan";
import { listSpri, type SpriDTO } from "@/lib/api/spri/spri";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { dtoToKunjunganRecord } from "../kunjunganRiwayatApi";
import { dtoToBillingRecord } from "../patientBillingApi";
import { UUID_RE } from "./dasborShared";
import {
  ingatanDokter, ingatanJadwal, ingatanRiwayat, ingatanRuangan, ingatanSpri, ingatanTagihan, SEMUA,
} from "./ingatanDasbor";

type Nama = Record<string, string>;

const TANPA_NAMA: Nama = {};
const TANPA_SPRI: Record<string, SpriDTO> = {};

async function ambilSpri(signal: AbortSignal): Promise<Record<string, SpriDTO>> {
  const daftar = await listSpri({}, signal);
  return Object.fromEntries(daftar.flatMap((s) => [s.kunjunganId, s.riKunjunganId].flatMap((id) => (id ? [[id, s]] : []))));
}

async function ambilNamaRuangan(signal: AbortSignal): Promise<Nama> {
  const pohon = await getTree(signal);
  return Object.fromEntries(pohon.flatMap((n) => (n.type === "Location" ? [[n.id, n.name]] : [])));
}

const idDokter = (riwayat: readonly KunjunganRecord[]) =>
  [...new Set(riwayat.flatMap((k) => k.dpjpId ?? []))].filter((id) => UUID_RE.test(id));

const namaDiingat = (riwayat: readonly KunjunganRecord[]): Nama =>
  Object.fromEntries(idDokter(riwayat).flatMap((id) => {
    const nama = ingatanDokter.ambil(id);
    return nama ? [[id, nama]] : [];
  }));

async function ambilNamaDokter(id: string, signal: AbortSignal): Promise<[string, string]> {
  const { namaTampil } = await getDokter(id, signal);
  ingatanDokter.simpan(id, namaTampil);
  return [id, namaTampil];
}

function useNamaDokter(riwayat: readonly KunjunganRecord[]): Nama {
  const [nama, setNama] = useState(() => namaDiingat(riwayat));

  useEffect(() => {
    const belum = idDokter(riwayat).filter((id) => !(id in nama));
    if (belum.length === 0) return;
    const kontrol = new AbortController();
    void Promise.allSettled(belum.map((id) => ambilNamaDokter(id, kontrol.signal))).then((hasil) => {
      const dapat = hasil.flatMap((h) => (h.status === "fulfilled" ? [h.value] : []));
      if (dapat.length > 0 && !kontrol.signal.aborted) setNama((lama) => ({ ...lama, ...Object.fromEntries(dapat) }));
    });
    return () => kontrol.abort();
  }, [riwayat, nama]);

  return nama;
}

const lengkapiNama = (k: KunjunganRecord, dokter: Nama, ruangan: Nama): KunjunganRecord => ({
  ...k,
  dokter: (k.dokter === "—" && k.dpjpId && dokter[k.dpjpId]) || k.dokter,
  ruangan: k.ruangan || (k.ruanganId ? ruangan[k.ruanganId] : undefined),
});

export function useDataDasbor(identitas: PatientMaster) {
  const { id } = identitas;
  const isDb = UUID_RE.test(id);

  const ambilRiwayat = useCallback(
    async (signal: AbortSignal) => (isDb ? (await listKunjungan({ patientId: id, limit: 50 }, signal)).items.map(dtoToKunjunganRecord) : null),
    [id, isDb],
  );
  const ambilTagihan = useCallback(
    async (signal: AbortSignal) => (isDb ? (await listPatientBilling(id, signal)).map(dtoToBillingRecord) : null),
    [id, isDb],
  );
  const ambilJadwal = useCallback(
    async (signal: AbortSignal) => (isDb ? listJadwalKontrolByPatient(id, signal) : null),
    [id, isDb],
  );

  const riwayat = useMuatIngat(ingatanRiwayat, id, ambilRiwayat);
  const tagihan = useMuatIngat(ingatanTagihan, id, ambilTagihan);
  const jadwal = useMuatIngat(ingatanJadwal, id, ambilJadwal);
  const spri = useMuatIngat(ingatanSpri, SEMUA, ambilSpri);
  const ruangan = useMuatIngat(ingatanRuangan, SEMUA, ambilNamaRuangan);

  const kunjungan = riwayat.data ?? identitas.riwayatKunjungan;
  const namaRuangan = ruangan.data ?? TANPA_NAMA;
  const namaDokter = useNamaDokter(kunjungan);

  const pasien = useMemo<PatientMaster>(
    () => ({
      ...identitas,
      riwayatKunjungan: kunjungan.map((k) => lengkapiNama(k, namaDokter, namaRuangan)),
      billing: tagihan.data ?? identitas.billing,
    }),
    [identitas, kunjungan, namaDokter, namaRuangan, tagihan.data],
  );

  return {
    isDb,
    pasien,
    jadwal,
    spriKunjungan: spri.data ?? TANPA_SPRI,
    muatSpri: spri.muat,
    riwayatSegar: riwayat.segar,
    galat: riwayat.galat ?? tagihan.galat ?? (jadwal.data && jadwal.galat),
    muatAktivitas: () => Promise.all([riwayat.muat(), tagihan.muat()]),
    muatSemua: () => Promise.all([riwayat.muat(), tagihan.muat(), jadwal.muat()]),
  };
}
