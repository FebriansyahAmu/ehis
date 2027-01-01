import * as defaultDal from "@/lib/dal/intensif/penilaianIntensifDal";
import type { DataPasien, Ukuran } from "@/lib/intensif/kriteria/batas";
import { ANGKA, KEADAAN, type KodeAngka, type KodeKeadaan } from "@/lib/intensif/kriteria/parameter";
import { daftarVasoaktif } from "@/lib/intensif/vasoaktif";
import { angkaHasil, rentangHasil } from "@/lib/lab/angkaHasil";
import type { HasilTerakhirDTO } from "@/lib/schemas/farmasi/klinis";
import { hasilPantauService, type PasienDipantau } from "@/lib/services/farmasi/hasilPantauService";
import { berwaktu } from "@/lib/services/vital/barisVital";
import { totalGcs, tulisGcs } from "@/lib/vital/gcs";
import { susunTerkini, type VitalTerkini } from "@/lib/vital/terkini";
import { vasoaktifBerjalan } from "./vasoaktifBerjalan";

export type PasienDinilai = PasienDipantau;

interface Ketergantungan {
  dal?: Pick<typeof defaultDal, "pengukuranTerbaru" | "fio2Sejak" | "ventilasiBerjalan">;
  hasil?: Pick<typeof hasilPantauService, "muat">;
  vasoaktif?: typeof vasoaktifBerjalan;
}

type Fio2Lembar = Awaited<ReturnType<typeof defaultDal.fio2Sejak>>[number];

const HASIL_DIBACA_MS = 72 * 3_600_000;
const FIO2_SEKITAR_MS = 3_600_000;

const NAMA_HASIL: Partial<Record<KodeAngka, string>> = {
  lajuNapas: "Laju napas",
  nadi: "Nadi",
  sistolik: "Tekanan darah sistolik",
  map: "MAP",
  spo2: "SpO2",
  suhu: "Suhu",
  ph: "pH",
  paco2: "pCO2",
  pao2: "pO2",
  fio2: "FiO2",
  laktat: "Laktat",
  natrium: "Natrium",
  kalium: "Kalium",
  kalsiumIon: "Kalsium ion",
  kreatinin: "Kreatinin",
};

const DICARI = (Object.entries(NAMA_HASIL) as [KodeAngka, string][]).map(([id, nama]) => ({ id, nama, satuan: ANGKA[id].satuan }));

const dariHasil = ({ satuanSama, nilai, satuan, waktu, asal }: HasilTerakhirDTO): Ukuran => ({
  nilai: satuanSama ? angkaHasil(nilai) ?? rentangHasil(nilai) : null,
  teks: satuan ? `${nilai} ${satuan}` : nilai,
  waktu,
  asal,
});

function persenOksigen(fio2: Ukuran | undefined): Ukuran | undefined {
  if (!fio2) return undefined;
  if (typeof fio2.nilai !== "number") return { ...fio2, nilai: null };
  const persen = fio2.nilai <= 1 ? fio2.nilai * 100 : fio2.nilai;
  return persen >= 21 && persen <= 100 ? { ...fio2, nilai: persen, teks: `${Math.round(persen)} %` } : { ...fio2, nilai: null };
}

const dariLembar = ({ fio2, perkiraan, waktu }: Fio2Lembar): Ukuran => ({
  nilai: fio2,
  teks: perkiraan ? `${fio2} %, perkiraan kanul nasal` : `${fio2} %`,
  waktu: waktu.toISOString(),
  asal: "Lembar pantau",
});

function terdekat(lembar: readonly Fio2Lembar[], waktu: string): Ukuran | undefined {
  const pada = Date.parse(waktu);
  const jarak = (f: Fio2Lembar) => Math.abs(f.waktu.getTime() - pada);
  const [dekat] = lembar.filter((f) => jarak(f) <= FIO2_SEKITAR_MS).sort((a, b) => jarak(a) - jarak(b));
  return dekat && dariLembar(dekat);
}

function rasioOksigen(pao2: Ukuran | undefined, fio2Lab: Ukuran | undefined, lembar: readonly Fio2Lembar[]): Ukuran | undefined {
  if (typeof pao2?.nilai !== "number" || !pao2.waktu) return undefined;
  const segas = fio2Lab?.waktu === pao2.waktu && typeof fio2Lab.nilai === "number";
  const fio2 = segas ? fio2Lab : terdekat(lembar, pao2.waktu);
  if (typeof fio2?.nilai !== "number") return undefined;
  const nilai = Math.round((pao2.nilai * 100) / fio2.nilai);
  return { nilai, teks: String(nilai), waktu: pao2.waktu, asal: `PaO₂ ${pao2.teks}, FiO₂ ${fio2.teks}` };
}

function terbaru(lab: Ukuran | undefined, [lembar]: readonly Fio2Lembar[]): Ukuran | undefined {
  if (!lembar) return lab;
  return lab?.waktu && lab.waktu > lembar.waktu.toISOString() ? lab : dariLembar(lembar);
}

const keadaan = (kode: KodeKeadaan, nilai: boolean, asal: string, rincian?: string): Ukuran => ({
  nilai,
  teks: rincian || KEADAAN[kode][nilai ? "ada" : "tidak"],
  waktu: null,
  asal,
});

function ukuranGcs(vital: VitalTerkini | null): Ukuran | undefined {
  const waktu = vital?.waktu.gcsEye;
  if (!vital || !waktu) return undefined;
  return { nilai: totalGcs(vital.vitalSigns), teks: tulisGcs(vital) ?? "Tidak dinilai", waktu, asal: "Tanda vital" };
}

export function makeDataPasienService({
  dal = defaultDal, hasil = hasilPantauService, vasoaktif = vasoaktifBerjalan,
}: Ketergantungan = {}) {
  async function muat(pasien: PasienDinilai, kini: Date): Promise<DataPasien> {
    const kunjunganIds = [...pasien.kunjunganIds];
    const sejak = new Date(kini.getTime() - HASIL_DIBACA_MS);
    const [terukur, pengukuran, fio2Lembar, ventilasi, obat] = await Promise.all([
      hasil.muat(pasien, DICARI, sejak),
      dal.pengukuranTerbaru(kunjunganIds, ["gcsEye", "gcsVerbal", "gcsMotor"]),
      dal.fio2Sejak(kunjunganIds, sejak),
      dal.ventilasiBerjalan(kunjunganIds),
      vasoaktif([kunjunganIds], kini),
    ]);
    const data: DataPasien = Object.fromEntries(terukur.map((h) => [h.parameter, dariHasil(h)]));
    const fio2Lab = persenOksigen(data.fio2);
    const fio2 = terbaru(fio2Lab, fio2Lembar);
    const nama = daftarVasoaktif([...obat.values()].flat());
    const gcs = ukuranGcs(susunTerkini(pengukuran.map(berwaktu)));
    return {
      ...data,
      ...(gcs && { gcs }),
      ...(fio2 && { fio2 }),
      rasioPf: rasioOksigen(data.pao2, fio2Lab, fio2Lembar),
      ventilator: keadaan("ventilator", ventilasi.length > 0, "Ventilator"),
      ventilatorInvasif: keadaan("ventilatorInvasif", ventilasi.some(({ jenis }) => jenis === "Invasif"), "Ventilator"),
      vasoaktif: keadaan("vasoaktif", nama.length > 0, "Resep", nama.join(", ")),
    };
  }

  return { muat };
}

export const dataPasienService = makeDataPasienService();
