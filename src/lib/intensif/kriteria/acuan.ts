import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { Batas } from "./batas";
import type { IsiKriteria, KelompokKriteria, Kriteria } from "./kriteria";

const SCCM = "SCCM 2016";
const UHWI = "UHWI 2019";
const KEBUMEN = "RSUD Kebumen 2025";
const MEURAXA = "RSUD Meuraxa 2022";
const HCU = "KMK 834/2010";

const NASIONAL = [KEBUMEN, MEURAXA];
const PEMAKAI_VENTILATOR = [KEBUMEN, SCCM, MEURAXA];

type Butir = readonly [id: string, kelompok: KelompokKriteria, teks: string, sumber: readonly string[], batas?: Batas];

const susun = (butir: readonly Butir[]): Kriteria[] =>
  butir.map(([id, kelompok, teks, sumber, batas = null]) => ({ id, kelompok, teks, sumber: sumber.join(", "), batas }));

export const ACUAN_KRITERIA: Partial<Record<JenisIntensif, IsiKriteria>> = {
  ICU: {
    masuk: susun([
      ["napas-ventilator", "Napas", "Memakai atau segera memerlukan ventilator", PEMAKAI_VENTILATOR, { banding: "ada", parameter: "ventilator" }],
      ["napas-oksigen", "Napas", "Kekurangan oksigen berat", [SCCM], { banding: "<", parameter: "rasioPf", nilai: 200 }],
      ["napas-karbondioksida", "Napas", "Gagal napas dengan CO₂ tinggi dan pH darah < 7,2 walaupun memakai ventilasi noninvasif", [SCCM]],
      ["napas-laju", "Napas", "Laju napas terlalu lambat atau terlalu cepat", [UHWI], { banding: "luar", parameter: "lajuNapas", nilai: 8, sampai: 30 }],
      ["napas-jalan", "Napas", "Jalan napas terancam tersumbat", [SCCM, UHWI]],
      ["sirkulasi-syok", "Sirkulasi", "Syok, atau memerlukan infus vasopresor, inotropik, atau antiaritmia", PEMAKAI_VENTILATOR, { banding: "ada", parameter: "vasoaktif" }],
      ["sirkulasi-nadi", "Sirkulasi", "Nadi sangat lambat dan bergejala, atau sangat cepat dan menetap", [SCCM], { banding: "luar", parameter: "nadi", nilai: 40, sampai: 150 }],
      ["sirkulasi-irama", "Sirkulasi", "Gangguan irama jantung yang mengancam nyawa", [SCCM, UHWI]],
      ["saraf-kesadaran", "Saraf", "Kesadaran menurun dan perlu dipantau tiap jam", [SCCM], { banding: "≤", parameter: "gcs", nilai: 8 }],
      ["saraf-otot", "Saraf", "Kelemahan otot yang mengancam pernapasan", [SCCM, UHWI]],
      ["ginjal-dialisis", "Ginjal", "Memerlukan cuci darah saat kondisinya tidak stabil", [SCCM]],
      ["ginjal-urine", "Ginjal", "Urine < 0,3 ml/kg/jam selama 24 jam, tanpa urine 12 jam, atau kreatinin 3 kali nilai awal", [SCCM]],
      ["metabolik-natrium", "Metabolik", "Natrium darah sangat rendah atau sangat tinggi", [SCCM], { banding: "luar", parameter: "natrium", nilai: 110, sampai: 160 }],
      ["metabolik-kalium", "Metabolik", "Kalium darah sangat rendah atau sangat tinggi", [SCCM], { banding: "luar", parameter: "kalium", nilai: 2.5, sampai: 6 }],
      ["umum-bedah", "Umum", "Sesudah bedah besar atau rumit yang memerlukan pemantauan ketat", [KEBUMEN, SCCM]],
    ]),
    keluar: susun([
      ["napas-tanpa-ventilator", "Napas", "Tidak lagi memakai ventilator invasif", [SCCM], { banding: "tidak", parameter: "ventilatorInvasif" }],
      ["napas-oksigen-rendah", "Napas", "Oksigennya cukup dengan FiO₂ rendah", [SCCM], { banding: "≤", parameter: "fio2", nilai: 50 }],
      ["napas-laju", "Napas", "Laju napas stabil", [UHWI], { banding: "antara", parameter: "lajuNapas", nilai: 8, sampai: 30 }],
      ["sirkulasi-obat", "Sirkulasi", "Infus obat tekanan darah sudah berhenti paling sedikit 6 jam", [SCCM]],
      ["sirkulasi-tekanan", "Sirkulasi", "Tekanan darah stabil", [UHWI], { banding: ">", parameter: "sistolik", nilai: 90 }],
      ["sirkulasi-irama", "Sirkulasi", "Irama jantung terkendali", [SCCM, UHWI]],
      ["saraf-kesadaran", "Saraf", "Kesadaran kembali seperti semula dan jalan napas aman", [KEBUMEN, SCCM, UHWI], { banding: ">", parameter: "gcs", nilai: 12 }],
      ["metabolik-terkendali", "Metabolik", "Perdarahan, infeksi, dan kelainan metabolik terkendali tanpa pantauan tiap jam", [SCCM]],
      ["umum-obat", "Umum", "Obatnya bisa diberikan dengan aman di ruangan tujuan", [SCCM]],
      ["umum-bertahan", "Umum", "Keadaan di atas sudah bertahan 12–24 jam", [UHWI]],
    ]),
  },
  HCU: {
    masuk: susun([
      ["umum-satu-organ", "Umum", "Gagal satu organ dengan risiko tinggi komplikasi", [HCU]],
      ["umum-perioperatif", "Umum", "Memerlukan perawatan perioperatif", [HCU]],
    ]),
    keluar: susun([
      ["umum-stabil", "Umum", "Kondisinya stabil dan tidak memerlukan pantauan ketat", [HCU]],
    ]),
  },
  ICCU: {
    masuk: susun([
      ["sirkulasi-koroner", "Sirkulasi", "Sindrom koroner akut dengan komplikasi atau risiko tinggi", NASIONAL],
      ["sirkulasi-irama", "Sirkulasi", "Gangguan irama jantung yang mengancam nyawa", NASIONAL],
      ["sirkulasi-syok", "Sirkulasi", "Syok kardiogenik", NASIONAL, { banding: "ada", parameter: "vasoaktif" }],
      ["sirkulasi-tamponade", "Sirkulasi", "Tamponade jantung", NASIONAL],
      ["sirkulasi-hipertensi", "Sirkulasi", "Hipertensi emergensi", NASIONAL],
      ["napas-edema", "Napas", "Edema paru akut", NASIONAL],
    ]),
    keluar: susun([
      ["sirkulasi-nyeri", "Sirkulasi", "Bebas nyeri dada selama 24–48 jam", NASIONAL],
      ["sirkulasi-obat", "Sirkulasi", "Tidak lagi memerlukan obat vasoaktif", NASIONAL, { banding: "tidak", parameter: "vasoaktif" }],
      ["napas-laju", "Napas", "Laju napas stabil", NASIONAL, { banding: "<", parameter: "lajuNapas", nilai: 28 }],
      ["napas-tanpa-ventilator", "Napas", "Tidak lagi memakai alat bantu napas", NASIONAL, { banding: "tidak", parameter: "ventilator" }],
    ]),
  },
  PICU: {
    masuk: susun([
      ["napas-ventilator", "Napas", "Memakai atau segera memerlukan ventilator", NASIONAL, { banding: "ada", parameter: "ventilator" }],
      ["napas-oksigen", "Napas", "Memerlukan oksigen berkadar tinggi", NASIONAL, { banding: ">", parameter: "fio2", nilai: 50 }],
      ["sirkulasi-syok", "Sirkulasi", "Syok, atau memerlukan obat vasoaktif", NASIONAL, { banding: "ada", parameter: "vasoaktif" }],
      ["saraf-kejang", "Saraf", "Kejang yang tidak membaik", NASIONAL],
      ["umum-resusitasi", "Umum", "Sesudah resusitasi", NASIONAL],
      ["umum-organ", "Umum", "Gagal lebih dari satu organ", NASIONAL],
    ]),
    keluar: susun([
      ["napas-stabil", "Napas", "Napas stabil dengan oksigen minimal", NASIONAL],
      ["napas-tanpa-ventilator", "Napas", "Tidak memakai ventilator terus-menerus", NASIONAL, { banding: "tidak", parameter: "ventilator" }],
      ["sirkulasi-stabil", "Sirkulasi", "Sirkulasi stabil", NASIONAL],
      ["saraf-kejang", "Saraf", "Kejang terkendali", NASIONAL],
    ]),
  },
  NICU: {
    masuk: susun([
      ["kelahiran-berat", "Kelahiran", "Berat lahir < 1.500 gram", NASIONAL],
      ["kelahiran-usia", "Kelahiran", "Usia kehamilan < 32 minggu", NASIONAL],
      ["kelahiran-apgar", "Kelahiran", "Nilai Apgar < 4", NASIONAL],
      ["kelahiran-bawaan", "Kelahiran", "Kelainan bawaan berat", NASIONAL],
      ["napas-gangguan", "Napas", "Gangguan napas", NASIONAL, { banding: "ada", parameter: "ventilator" }],
      ["sirkulasi-gangguan", "Sirkulasi", "Gangguan sirkulasi", NASIONAL, { banding: "ada", parameter: "vasoaktif" }],
      ["saraf-kejang", "Saraf", "Kejang", NASIONAL],
      ["umum-operasi", "Umum", "Sesudah operasi", NASIONAL],
    ]),
    keluar: susun([
      ["napas-stabil", "Napas", "Napas stabil dengan oksigen minimal", NASIONAL],
      ["napas-tanpa-ventilator", "Napas", "Tidak memakai ventilator terus-menerus", NASIONAL, { banding: "tidak", parameter: "ventilator" }],
      ["sirkulasi-stabil", "Sirkulasi", "Sirkulasi stabil", NASIONAL],
    ]),
  },
};
