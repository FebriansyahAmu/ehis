import { punyaIzin, type Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as izinPraktikDal from "@/lib/dal/master/beranda/izinPraktikDal";
import * as jumlahDal from "@/lib/dal/master/beranda/jumlahDal";
import * as kesiapanDal from "@/lib/dal/master/beranda/kesiapanDal";
import * as komposisiDal from "@/lib/dal/master/beranda/komposisiDal";
import * as perubahanDal from "@/lib/dal/master/beranda/perubahanDal";
import { kunciBoleh, type Boleh } from "@/lib/master/beranda/izin";
import { ringkasIzinPraktik, type IzinPraktik } from "@/lib/master/beranda/izinPraktik";
import { IZIN_JUMLAH } from "@/lib/master/beranda/jumlah";
import { ATURAN_KESIAPAN, IZIN_KESIAPAN, type ButirKesiapan } from "@/lib/master/beranda/kesiapan";
import { IZIN_KOMPOSISI } from "@/lib/master/beranda/komposisi";
import { hariPertama, IZIN_PERUBAHAN, susunPerubahan, type PerubahanMaster } from "@/lib/master/beranda/perubahan";
import { SPESIALIS_LABEL } from "@/lib/schemas/dokter";
import type { BerandaMasterDTO } from "@/lib/schemas/master/beranda";
import { namaTampilPegawai } from "@/lib/services/actorName";
import { rsDayKey, rsStartOfDay, rsTimeZone } from "@/lib/time/rsTime";
import { tarifDibutuhkan } from "./tarifDibutuhkan";

const IZIN_DOKTER = "master.dokter";
const IZIN_TARIF = "master.tarif";

interface Deps {
  clock?: Clock;
  jumlah?: typeof jumlahDal;
  kesiapan?: typeof kesiapanDal;
  komposisi?: typeof komposisiDal;
  izinPraktik?: typeof izinPraktikDal;
  perubahan?: typeof perubahanDal;
}

export function makeBerandaMasterService(deps: Deps = {}) {
  const clock = deps.clock ?? systemClock;
  const jumlah = deps.jumlah ?? jumlahDal;
  const kesiapan = deps.kesiapan ?? kesiapanDal;
  const komposisi = deps.komposisi ?? komposisiDal;
  const izinPraktik = deps.izinPraktik ?? izinPraktikDal;
  const perubahan = deps.perubahan ?? perubahanDal;

  async function hitungKesiapan(boleh: Boleh, hariIni: string): Promise<ButirKesiapan[]> {
    const tarif = tarifDibutuhkan(boleh(IZIN_TARIF) ? await kesiapan.listRuangDipakai() : []);
    const kunci = kunciBoleh(IZIN_KESIAPAN, boleh).filter((k) => tarif.tindakan.length > 0 || ATURAN_KESIAPAN[k].izin !== IZIN_TARIF);
    return kesiapan.hitung(kunci, { hariIni, tarif });
  }

  async function hitungIzinPraktik(boleh: Boleh, hariIni: string): Promise<IzinPraktik | null> {
    if (!boleh(IZIN_DOKTER)) return null;
    const dokter = await izinPraktik.listDokterAktif();
    return ringkasIzinPraktik(
      dokter.map(({ id, noSip, sipBerlakuHingga, spesialisKode, pegawai }) => ({
        id,
        nama: namaTampilPegawai(pegawai),
        spesialis: SPESIALIS_LABEL[spesialisKode],
        noSip,
        berlakuHingga: sipBerlakuHingga?.toISOString().slice(0, 10) ?? null,
      })),
      hariIni,
    );
  }

  async function hitungPerubahan(boleh: Boleh, hariIni: string): Promise<PerubahanMaster | null> {
    const sumber = kunciBoleh(IZIN_PERUBAHAN, boleh);
    const sejak = rsStartOfDay(hariPertama(hariIni));
    if (sumber.length === 0 || !sejak) return null;
    return susunPerubahan(await perubahan.listHarian(sumber, { sejak, zona: rsTimeZone() }), hariIni);
  }

  async function muat(actor: Actor): Promise<BerandaMasterDTO> {
    const boleh: Boleh = (izin) => punyaIzin(actor, izin, "read");
    const kini = clock.now();
    const hariIni = rsDayKey(kini);
    const [hasilJumlah, hasilKesiapan, hasilKomposisi, hasilIzin, hasilPerubahan] = await Promise.all([
      jumlah.hitung(kunciBoleh(IZIN_JUMLAH, boleh)),
      hitungKesiapan(boleh, hariIni),
      komposisi.komposisi(kunciBoleh(IZIN_KOMPOSISI, boleh)),
      hitungIzinPraktik(boleh, hariIni),
      hitungPerubahan(boleh, hariIni),
    ]);
    return {
      dihitungAt: kini.toISOString(),
      jumlah: hasilJumlah,
      kesiapan: hasilKesiapan,
      komposisi: hasilKomposisi,
      izinPraktik: hasilIzin,
      perubahan: hasilPerubahan,
    };
  }

  return { muat };
}

export const berandaMasterService = makeBerandaMasterService();
