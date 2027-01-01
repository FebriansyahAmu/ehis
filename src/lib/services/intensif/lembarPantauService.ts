import type { Actor } from "@/lib/auth/actor";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as rawatDal from "@/lib/dal/intensif/rawatDal";
import * as rencanaPantauDal from "@/lib/dal/intensif/rencanaPantauDal";
import * as observationDal from "@/lib/dal/observationDal";
import * as ventilasiDal from "@/lib/dal/ventilasi/ventilasiDal";
import { Errors } from "@/lib/errors/appError";
import { masukIntensif } from "@/lib/intensif/masuk";
import { jadwalPantau, jedaPantauMenit } from "@/lib/intensif/pantauan";
import { rentangLembar } from "@/lib/intensif/pantau/lembar";
import { skalaDewasa } from "@/lib/intensif/pantau/nilai";
import { beratPrediksi, ventilatorPada } from "@/lib/intensif/pantau/ventilator";
import { jedaBerlaku } from "@/lib/intensif/rencana/jeda";
import { hitungPenilaian, mulaiPenilaian } from "@/lib/intensif/rencana/penilaianHarian";
import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import type { LembarPantauDTO, LembarPantauQuery, VentilatorLembarDTO } from "@/lib/schemas/intensif/pantau";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import { acuanPada } from "@/lib/services/vital/acuanVital";
import { keEpisode, kePenilaianTercatat, ventilatorDari } from "@/lib/services/vital/barisPantau";
import { berwaktu, keObservasiDTO } from "@/lib/services/vital/barisVital";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { susunTerkini } from "@/lib/vital/terkini";
import { muatCairan } from "./cairan/muatCairan";
import { rangkaiRawat } from "./rawatIntensif";
import { keRencanaDTO } from "./rencanaPantau/barisRencana";
import { susunKeadaanRencana } from "./rencanaPantau/keadaanRencana";
import { rencanaPantauService } from "./rencanaPantau/rencanaPantauService";

interface Ketergantungan {
  dal?: Pick<typeof penilaianDal, "kunjungan" | "ruangan">;
  rawat?: Pick<typeof rawatDal, "listAsalIgd">;
  observasi?: Pick<typeof observationDal, "rentang" | "pengukuranTerbaru" | "pantauTerakhir" | "terakhirDiukur" | "penilaianSejak" | "ventilatorTerakhir">;
  ventilasi?: Pick<typeof ventilasiDal, "list">;
  cairan?: typeof muatCairan;
  rencanaDal?: Pick<typeof rencanaPantauDal, "listRencana" | "listOksigen">;
  hakRencana?: typeof rencanaPantauService.hak;
  aturanShift?: () => ReturnType<typeof muatAturanShift>;
}

const instan = (jamDinding: string): Date => {
  const waktu = parseClientDateTime(jamDinding);
  if (!waktu) throw Errors.validation("Tanggal lembar tidak valid");
  return waktu;
};

const jepit = (tanggal: string, awal: string, akhir: string): string => (tanggal < awal ? awal : tanggal > akhir ? akhir : tanggal);

export function makeLembarPantauService({
  dal = penilaianDal, rawat = rawatDal, observasi = observationDal, ventilasi = ventilasiDal, cairan = muatCairan, rencanaDal = rencanaPantauDal, hakRencana = rencanaPantauService.hak,
  aturanShift = muatAturanShift,
}: Ketergantungan = {}) {
  async function ventilator(kunjunganIds: readonly string[], kini: Date): Promise<VentilatorLembarDTO> {
    const episode = (await ventilasi.list(kunjunganIds)).map(keEpisode);
    const berjalan = ventilatorPada(episode, kini.toISOString());
    const terakhir = berjalan && await observasi.ventilatorTerakhir(kunjunganIds, new Date(berjalan.mulaiAt));
    const setelan = terakhir?.pantau ? ventilatorDari(terakhir.pantau) : null;
    if (!terakhir || !setelan) return { episode, setelanTerakhir: null };
    const { mode, ventLaju, ventTekanan, ventPeep } = setelan;
    return { episode, setelanTerakhir: { waktu: terakhir.waktuObservasi.toISOString(), setelan: { mode, ventLaju, ventTekanan, ventPeep } } };
  }

  async function lembar(kunjunganId: string, { tanggal: diminta }: LembarPantauQuery, actor: Actor, kini = new Date()): Promise<LembarPantauDTO> {
    const [kunjungan, asalIgd, aturan] = await Promise.all([dal.kunjungan(kunjunganId), rawat.listAsalIgd([kunjunganId]), aturanShift()]);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    const { kunjunganIds, rawat: riwayat } = rangkaiRawat(kunjungan, asalIgd);

    const hariIni = dinasSaat(aturan, kini).tanggal;
    const tanggalAwal = dinasSaat(aturan, riwayat.mulaiAt).tanggal;
    const tanggal = jepit(diminta ?? hariIni, tanggalAwal, hariIni);
    const { mulai, akhir } = rentangLembar(aturan, tanggal);
    const [mulaiAt, akhirAt] = [instan(mulai), instan(akhir)];
    const masukAt = masukIntensif(riwayat).pada;
    const mulaiDinilaiAt = mulaiPenilaian(masukAt, kini);
    const acuan = acuanPada(kunjungan.pasien.tanggalLahir, kini);
    const dewasa = skalaDewasa(acuan.kelompok);

    const [ruangan, baris, terbaru, pantauTerakhir, terakhirDiukur, dinilai, rencana, oksigen, hak, cairanHari, ventilasiRawat] = await Promise.all([
      kunjungan.ruanganId ? dal.ruangan(kunjungan.ruanganId) : null,
      observasi.rentang(kunjunganIds, mulaiAt, akhirAt),
      observasi.pengukuranTerbaru(kunjunganIds),
      observasi.pantauTerakhir(kunjunganIds),
      observasi.terakhirDiukur(kunjunganIds),
      observasi.penilaianSejak(kunjunganIds, mulaiDinilaiAt),
      rencanaDal.listRencana(kunjunganIds),
      rencanaDal.listOksigen(kunjunganIds),
      hakRencana(actor),
      cairan(
        { kunjunganId, kunjunganIds, mulaiAt: riwayat.mulaiAt, selesaiAt: kunjungan.selesaiAt, aturan },
        { tanggal, rentang: { mulaiAt, akhirAt }, kini, tandaiKurang: dewasa },
      ),
      ventilator(kunjunganIds, kini),
    ]);
    const jenis = ruangan && ruangIntensif(ruangan.locationType) ? ruangan.locationType : null;
    const terakhirAt = terakhirDiukur.reduce<Date | null>((akhirnya, { waktu }) => (akhirnya && akhirnya > waktu ? akhirnya : waktu), null);
    const terkini = susunTerkini(terbaru.map(berwaktu));
    const keadaan = susunKeadaanRencana({ rencana, oksigen, rawat: riwayat, jenis }, kini);
    const jeda = jenis && jedaBerlaku(jenis, keadaan.berlaku);

    return {
      tanggal,
      hariIni,
      tanggalAwal,
      mulaiAt: mulaiAt.toISOString(),
      akhirAt: akhirAt.toISOString(),
      masukAt: jenis && masukAt.toISOString(),
      jadwal: jeda && { ...jeda, jatuhTempoAt: jadwalPantau({ jedaMenit: jeda.jedaMenit, masukAt, terakhirAt, kini }).jatuhTempoAt.toISOString() },
      rencana: jenis && {
        ...hak,
        berlaku: keadaan.berlaku && keRencanaDTO(keadaan.berlaku),
        riwayat: keadaan.semua.map(keRencanaDTO).reverse(),
        jedaRuanganMenit: jedaPantauMenit(jenis),
        sasaran: keadaan.sasaranPada(kini),
        oksigen: keadaan.oksigen,
      },
      penilaian: jenis ? hitungPenilaian(dinilai.map(kePenilaianTercatat), { mulaiAt: mulaiDinilaiAt, kini, kelompok: acuan.kelompok }) : [],
      acuan: { ...acuan, beratPrediksi: dewasa ? beratPrediksi(kunjungan.pasien.gender, terkini?.vitalSigns.tinggiBadan ?? null) : null },
      terkini,
      pantauTerakhir: pantauTerakhir && keObservasiDTO(pantauTerakhir),
      baris: baris.map((b) => ({ ...keObservasiDTO(b), sasaran: keadaan.sasaranPada(b.waktuObservasi) })),
      cairan: { ...cairanHari, bolehTarget: hak.dokterSendiri !== null },
      ventilator: ventilasiRawat,
    };
  }

  return { lembar };
}

export const lembarPantauService = makeLembarPantauService();
