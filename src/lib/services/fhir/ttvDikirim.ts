import "server-only";
import { listTtv } from "@/lib/dal/fhir/clinicalSourceDal";
import * as encounterSrc from "@/lib/dal/fhir/encounterSourceDal";
import { riwayatLokasi } from "@/lib/fhir/links/lokasiRawat";
import { wakilShift, type RuangRawat } from "@/lib/fhir/links/wakilShift";
import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import { kePengukuran } from "@/lib/services/vital/barisVital";
import { jumlahBernilai } from "@/lib/vital/parameter";

async function ruangRawat(kunjunganId: string): Promise<RuangRawat[]> {
  const [kini, pindah] = await Promise.all([encounterSrc.getRuanganKini(kunjunganId), encounterSrc.listPindahRuangan(kunjunganId)]);
  const riwayat = kini ? riwayatLokasi(kini, pindah) : [];
  const ruangan = await encounterSrc.listRuangan([...new Set(riwayat.map((r) => r.ruanganId))]);
  const intensif = new Set(ruangan.filter((r) => ruangIntensif(r.locationType)).map((r) => r.id));
  return riwayat.map(({ ruanganId, mulai, selesai }) => ({ mulai, selesai, intensif: intensif.has(ruanganId) }));
}

export async function ttvDikirim(kunjunganId: string) {
  const [baris, ruang, aturan] = await Promise.all([listTtv(kunjunganId), ruangRawat(kunjunganId), muatAturanShift()]);
  return wakilShift(baris, ruang, {
    dinas: (waktu) => Object.values(dinasSaat(aturan, waktu)).join(" "),
    kelengkapan: (o) => jumlahBernilai(kePengukuran(o)),
    wajib: ({ beratBadan, tinggiBadan }) => beratBadan !== null || tinggiBadan !== null,
  });
}
