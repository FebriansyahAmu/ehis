import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as rawatDal from "@/lib/dal/intensif/rawatDal";
import * as observationDal from "@/lib/dal/observationDal";
import { Errors } from "@/lib/errors/appError";
import { masukIntensif } from "@/lib/intensif/masuk";
import { jadwalPantau, jedaPantauMenit } from "@/lib/intensif/pantauan";
import { rentangLembar } from "@/lib/intensif/pantau/lembar";
import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import type { LembarPantauDTO, LembarPantauQuery } from "@/lib/schemas/intensif/pantau";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import { acuanPada } from "@/lib/services/vital/acuanVital";
import { berwaktu, keObservasiDTO } from "@/lib/services/vital/barisVital";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { susunTerkini } from "@/lib/vital/terkini";
import { rangkaiRawat } from "./rawatIntensif";

interface Ketergantungan {
  dal?: Pick<typeof penilaianDal, "kunjungan" | "ruangan">;
  rawat?: Pick<typeof rawatDal, "listAsalIgd">;
  observasi?: Pick<typeof observationDal, "rentang" | "pengukuranTerbaru" | "pantauTerakhir" | "terakhirDiukur">;
  aturanShift?: () => ReturnType<typeof muatAturanShift>;
}

const instan = (jamDinding: string): Date => {
  const waktu = parseClientDateTime(jamDinding);
  if (!waktu) throw Errors.validation("Tanggal lembar tidak valid");
  return waktu;
};

const jepit = (tanggal: string, awal: string, akhir: string): string => (tanggal < awal ? awal : tanggal > akhir ? akhir : tanggal);

export function makeLembarPantauService({
  dal = penilaianDal, rawat = rawatDal, observasi = observationDal, aturanShift = muatAturanShift,
}: Ketergantungan = {}) {
  async function lembar(kunjunganId: string, { tanggal: diminta }: LembarPantauQuery, kini = new Date()): Promise<LembarPantauDTO> {
    const [kunjungan, asalIgd, aturan] = await Promise.all([dal.kunjungan(kunjunganId), rawat.listAsalIgd([kunjunganId]), aturanShift()]);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    const { kunjunganIds, rawat: riwayat } = rangkaiRawat(kunjungan, asalIgd);

    const hariIni = dinasSaat(aturan, kini).tanggal;
    const tanggalAwal = dinasSaat(aturan, riwayat.mulaiAt).tanggal;
    const tanggal = jepit(diminta ?? hariIni, tanggalAwal, hariIni);
    const { mulai, akhir } = rentangLembar(aturan, tanggal);
    const [mulaiAt, akhirAt] = [instan(mulai), instan(akhir)];

    const [ruangan, baris, terbaru, pantauTerakhir, terakhirDiukur] = await Promise.all([
      kunjungan.ruanganId ? dal.ruangan(kunjungan.ruanganId) : null,
      observasi.rentang(kunjunganIds, mulaiAt, akhirAt),
      observasi.pengukuranTerbaru(kunjunganIds),
      observasi.pantauTerakhir(kunjunganIds),
      observasi.terakhirDiukur(kunjunganIds),
    ]);
    const jenis = ruangan && ruangIntensif(ruangan.locationType) ? ruangan.locationType : null;
    const masukAt = jenis && masukIntensif(riwayat).pada;
    const terakhirAt = terakhirDiukur.reduce<Date | null>((akhirnya, { waktu }) => (akhirnya && akhirnya > waktu ? akhirnya : waktu), null);

    return {
      tanggal,
      hariIni,
      tanggalAwal,
      mulaiAt: mulaiAt.toISOString(),
      akhirAt: akhirAt.toISOString(),
      masukAt: masukAt?.toISOString() ?? null,
      jadwal: jenis && masukAt && {
        jedaMenit: jedaPantauMenit(jenis),
        jatuhTempoAt: jadwalPantau({ jenis, masukAt, terakhirAt, kini }).jatuhTempoAt.toISOString(),
      },
      acuan: acuanPada(kunjungan.pasien.tanggalLahir, kini),
      terkini: susunTerkini(terbaru.map(berwaktu)),
      pantauTerakhir: pantauTerakhir && keObservasiDTO(pantauTerakhir),
      baris: baris.map(keObservasiDTO),
    };
  }

  return { lembar };
}

export const lembarPantauService = makeLembarPantauService();
