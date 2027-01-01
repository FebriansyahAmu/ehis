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
  dal?: Pick<typeof defaultDal, "pengukuranTerbaru" | "ventilasiBerjalan">;
  hasil?: Pick<typeof hasilPantauService, "muat">;
  vasoaktif?: typeof vasoaktifBerjalan;
}

const HASIL_DIBACA_MS = 72 * 3_600_000;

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

function rasioOksigen(pao2: Ukuran | undefined, fio2: Ukuran | undefined): Ukuran | undefined {
  if (typeof pao2?.nilai !== "number" || typeof fio2?.nilai !== "number" || pao2.waktu !== fio2.waktu) return undefined;
  const nilai = Math.round((pao2.nilai * 100) / fio2.nilai);
  return { nilai, teks: String(nilai), waktu: pao2.waktu, asal: `PaO₂ ${pao2.teks}, FiO₂ ${fio2.teks}` };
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
    const [terukur, pengukuran, ventilasi, obat] = await Promise.all([
      hasil.muat(pasien, DICARI, new Date(kini.getTime() - HASIL_DIBACA_MS)),
      dal.pengukuranTerbaru(kunjunganIds, ["gcsEye", "gcsVerbal", "gcsMotor"]),
      dal.ventilasiBerjalan(kunjunganIds),
      vasoaktif([kunjunganIds], kini),
    ]);
    const data: DataPasien = Object.fromEntries(terukur.map((h) => [h.parameter, dariHasil(h)]));
    const fio2 = persenOksigen(data.fio2);
    const nama = daftarVasoaktif([...obat.values()].flat());
    const gcs = ukuranGcs(susunTerkini(pengukuran.map(berwaktu)));
    return {
      ...data,
      ...(gcs && { gcs }),
      ...(fio2 && { fio2 }),
      rasioPf: rasioOksigen(data.pao2, fio2),
      ventilator: keadaan("ventilator", ventilasi.length > 0, "Ventilator"),
      ventilatorInvasif: keadaan("ventilatorInvasif", ventilasi.some(({ jenis }) => jenis === "Invasif"), "Ventilator"),
      vasoaktif: keadaan("vasoaktif", nama.length > 0, "Resep", nama.join(", ")),
    };
  }

  return { muat };
}

export const dataPasienService = makeDataPasienService();
