import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as rawatDal from "@/lib/dal/intensif/rawatDal";
import { Errors } from "@/lib/errors/appError";
import { masaIntensif, namaRuanganPada } from "@/lib/intensif/masuk";
import { rentangLembar } from "@/lib/intensif/pantau/lembar";
import { ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import { akhirRawatKunjungan } from "@/lib/services/kunjungan/menungguAdmisi";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { rangkaiRawat } from "./rawatIntensif";

export interface SumberRawatLembar {
  dal?: Pick<typeof penilaianDal, "kunjungan" | "ruangan">;
  rawat?: Pick<typeof rawatDal, "listAsalIgd">;
  aturanShift?: typeof muatAturanShift;
}

export type RawatLembar = Awaited<ReturnType<typeof muatRawatLembar>>;

const SEBELUMNYA_MS = 1;

const instan = (jamDinding: string): Date => {
  const waktu = parseClientDateTime(jamDinding);
  if (!waktu) throw Errors.validation("Tanggal lembar tidak valid");
  return waktu;
};

export async function muatRawatLembar(
  kunjunganId: string, kini: Date, { dal = penilaianDal, rawat = rawatDal, aturanShift = muatAturanShift }: SumberRawatLembar = {},
) {
  const [kunjungan, asalIgd, aturan] = await Promise.all([dal.kunjungan(kunjunganId), rawat.listAsalIgd([kunjunganId]), aturanShift()]);
  if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
  const [ruangan, selesaiAt] = await Promise.all([kunjungan.ruanganId ? dal.ruangan(kunjungan.ruanganId) : null, akhirRawatKunjungan(kunjungan, kini)]);
  const { kunjunganIds, rawat: riwayat, igd } = rangkaiRawat(kunjungan, asalIgd);
  const jenis: JenisIntensif | null = ruangan && ruangIntensif(ruangan.locationType) ? ruangan.locationType : null;
  const masa = masaIntensif(riwayat, jenis);

  const tanggalDari = (waktu: Date): string => dinasSaat(aturan, waktu).tanggal;
  const pulangAt = selesaiAt && selesaiAt < kini ? selesaiAt : null;
  const keluarAt = jenis ? pulangAt : masa.at(-1)?.keluarAt ?? pulangAt;
  const tanggalAkhir = tanggalDari(keluarAt ? new Date(keluarAt.getTime() - SEBELUMNYA_MS) : kini);

  const rentang = (tanggal: string) => {
    const { mulai, akhir } = rentangLembar(aturan, tanggal);
    return { mulaiAt: instan(mulai), akhirAt: instan(akhir) };
  };

  function ruanganLembar(tanggal: string): string | null {
    const { mulaiAt, akhirAt } = rentang(tanggal);
    const terakhir = masa.findLast((satu) => satu.masukAt < akhirAt && (satu.keluarAt === null || satu.keluarAt > mulaiAt));
    if (!terakhir) return null;
    const saat = new Date(Math.min(akhirAt.getTime(), (terakhir.keluarAt ?? kini).getTime()) - SEBELUMNYA_MS);
    const diIgd = igd !== null && saat < (kunjungan!.dilayaniAt ?? kunjungan!.waktuKunjungan);
    return diIgd ? namaRuanganPada(igd.mutasi, saat, null) : namaRuanganPada(kunjungan!.mutasi, saat, ruangan?.nama ?? null);
  }

  return {
    kunjungan,
    kunjunganIds,
    riwayat,
    aturan,
    masa,
    jenis,
    ruanganLembar,
    selesaiAt,
    keluarAt,
    hariIni: tanggalDari(kini),
    tanggalAwal: tanggalDari(jenis ? riwayat.mulaiAt : masa[0]?.masukAt ?? riwayat.mulaiAt),
    tanggalAkhir,
    rentang,
  };
}
