import { punyaIzin, type Actor } from "@/lib/auth/actor";
import * as cpptDal from "@/lib/dal/cppt/cpptDal";
import * as rencanaPantauDal from "@/lib/dal/intensif/rencanaPantauDal";
import * as observationDal from "@/lib/dal/observationDal";
import * as ventilasiDal from "@/lib/dal/ventilasi/ventilasiDal";
import { masukIntensif } from "@/lib/intensif/masuk";
import { jadwalPantau, jedaPantauMenit } from "@/lib/intensif/pantauan";
import { skalaDewasa } from "@/lib/intensif/pantau/nilai";
import { beratPrediksi, setelanAlat, ventilatorPada } from "@/lib/intensif/pantau/ventilator";
import { jedaBerlaku } from "@/lib/intensif/rencana/jeda";
import { hitungPenilaian, mulaiPenilaian } from "@/lib/intensif/rencana/penilaianHarian";
import type { LembarPantauDTO, LembarPantauQuery, VentilatorLembarDTO } from "@/lib/schemas/intensif/pantau";
import { keEntryDTO } from "@/lib/services/cppt/cpptMapper";
import { acuanPada } from "@/lib/services/vital/acuanVital";
import { keEpisode, kePenilaianTercatat, ventilatorDari } from "@/lib/services/vital/barisPantau";
import { berwaktu, keObservasiDTO } from "@/lib/services/vital/barisVital";
import { susunTerkini } from "@/lib/vital/terkini";
import { muatCairan } from "./cairan/muatCairan";
import { pengesahanPantauService } from "./pengesahan/pengesahanPantauService";
import { muatRawatLembar, type RawatLembar } from "./rawatLembar";
import { keRencanaDTO } from "./rencanaPantau/barisRencana";
import { susunKeadaanRencana } from "./rencanaPantau/keadaanRencana";
import { rencanaPantauService } from "./rencanaPantau/rencanaPantauService";

interface Ketergantungan {
  muatRawat?: (kunjunganId: string, kini: Date) => Promise<RawatLembar>;
  observasi?: Pick<typeof observationDal, "rentang" | "pengukuranTerbaru" | "pantauTerakhir" | "terakhirDiukur" | "penilaianSejak" | "ventilatorTerakhir">;
  ventilasi?: Pick<typeof ventilasiDal, "list">;
  cairan?: typeof muatCairan;
  rencanaDal?: Pick<typeof rencanaPantauDal, "listRencana" | "listOksigen">;
  hakRencana?: typeof rencanaPantauService.hak;
  pengesahan?: Pick<typeof pengesahanPantauService, "ringkas">;
  catatan?: Pick<typeof cpptDal, "listDokter">;
}

const jepit = (tanggal: string, awal: string, akhir: string): string => (tanggal < awal ? awal : tanggal > akhir ? akhir : tanggal);

export function makeLembarPantauService({
  muatRawat = (id, kini) => muatRawatLembar(id, kini), observasi = observationDal, ventilasi = ventilasiDal, cairan = muatCairan, rencanaDal = rencanaPantauDal, hakRencana = rencanaPantauService.hak,
  pengesahan = pengesahanPantauService, catatan = cpptDal,
}: Ketergantungan = {}) {
  async function ventilator(kunjunganIds: readonly string[], kini: Date): Promise<VentilatorLembarDTO> {
    const episode = (await ventilasi.list(kunjunganIds)).map(keEpisode);
    const berjalan = ventilatorPada(episode, kini.toISOString());
    const terakhir = berjalan && await observasi.ventilatorTerakhir(kunjunganIds, new Date(berjalan.mulaiAt));
    const setelan = terakhir?.pantau ? ventilatorDari(terakhir.pantau) : null;
    if (!terakhir || !setelan) return { episode, setelanTerakhir: null };
    return { episode, setelanTerakhir: { waktu: terakhir.waktuObservasi.toISOString(), setelan: setelanAlat(setelan) } };
  }

  async function lembar(kunjunganId: string, { tanggal: diminta }: LembarPantauQuery, actor: Actor, kini = new Date()): Promise<LembarPantauDTO> {
    const rawat = await muatRawat(kunjunganId, kini);
    const { kunjungan, kunjunganIds, riwayat, aturan, jenis, selesaiAt, hariIni, tanggalAwal, tanggalAkhir } = rawat;
    const tanggal = jepit(diminta ?? tanggalAkhir, tanggalAwal, tanggalAkhir);
    const { mulaiAt, akhirAt } = rawat.rentang(tanggal);
    const masukAt = masukIntensif(riwayat).pada;
    const mulaiDinilaiAt = mulaiPenilaian(masukAt, kini);
    const acuan = acuanPada(kunjungan.pasien.tanggalLahir, kini);
    const dewasa = skalaDewasa(acuan.kelompok);
    const hakAktor = hakRencana(actor);

    const [baris, terbaru, pantauTerakhir, terakhirDiukur, dinilai, rencana, oksigen, hak, cairanHari, ventilasiRawat, perkembangan, disahkan] = await Promise.all([
      observasi.rentang(kunjunganIds, mulaiAt, akhirAt),
      observasi.pengukuranTerbaru(kunjunganIds),
      observasi.pantauTerakhir(kunjunganIds),
      observasi.terakhirDiukur(kunjunganIds),
      observasi.penilaianSejak(kunjunganIds, mulaiDinilaiAt),
      rencanaDal.listRencana(kunjunganIds),
      rencanaDal.listOksigen(kunjunganIds),
      hakAktor,
      cairan(
        { kunjunganId, kunjunganIds, mulaiAt: riwayat.mulaiAt, selesaiAt, aturan },
        { tanggal, rentang: { mulaiAt, akhirAt }, kini, tandaiKurang: dewasa },
      ),
      ventilator(kunjunganIds, kini),
      punyaIzin(actor, "clinical.cppt", "read") ? catatan.listDokter(kunjunganIds, { mulaiAt, akhirAt }) : null,
      hakAktor.then(({ dokterSendiri }) => pengesahan.ringkas(rawat, tanggal, actor, dokterSendiri, kini)),
    ]);
    const terakhirAt = terakhirDiukur.reduce<Date | null>((akhirnya, { waktu }) => (akhirnya && akhirnya > waktu ? akhirnya : waktu), null);
    const terkini = susunTerkini(terbaru.map(berwaktu));
    const keadaan = susunKeadaanRencana({ rencana, oksigen, rawat: riwayat, jenis }, kini);
    const jeda = jenis && jedaBerlaku(jenis, keadaan.berlaku);

    return {
      tanggal,
      hariIni,
      tanggalAwal,
      tanggalAkhir,
      mulaiAt: mulaiAt.toISOString(),
      akhirAt: akhirAt.toISOString(),
      ruangan: rawat.ruanganLembar(tanggal),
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
      perkembangan: perkembangan && { penulis: hak.dokterSendiri, catatan: perkembangan.map(keEntryDTO) },
      pengesahan: disahkan,
    };
  }

  return { lembar };
}

export const lembarPantauService = makeLembarPantauService();
