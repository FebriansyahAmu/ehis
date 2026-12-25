import { asalRujukan } from "@/components/registration/patient/modals/daftar-kunjungan/daftarKunjunganApi";
import { rujukanLengkap } from "@/components/registration/patient/modals/daftar-kunjungan/validasiDaftar";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { jenisDraf, type Draf } from "@/lib/draf/simpananDraf";
import { dariHariIni } from "@/lib/draf/waktuDraf";
import { localYmd } from "@/lib/time/localTime";
import { BLANK_DRAFT, type BpjsData } from "../../sep/sepTypes";
import { gantiDiagnosa, isianPeserta, pilihanIcd, PPK_RS, RUJUKAN_KOSONG, type IsianSep } from "./isianSep";
import { jnsDariUnit, URUTAN_MEDAN, validasiSep, type LangkahSep, type UnitSep } from "./terbitSepTypes";

export interface KonteksSep {
  patient: PatientMaster;
  kunjungan: KunjunganRecord;
  peserta: BpjsData;
  petugas: string;
}

export interface DrafSep {
  peserta: BpjsData;
  isian: IsianSep;
  langkah: LangkahSep;
}

export const DRAF_SEP = jenisDraf<DrafSep>("sep", "Data SEP");

const LANGKAH_TANPA_RUJUKAN: readonly LangkahSep[] = ["sep", "periksa"];
const LANGKAH: Record<UnitSep, readonly LangkahSep[]> = {
  "Rawat Jalan": ["rujukan", "sep", "periksa"],
  IGD: LANGKAH_TANPA_RUJUKAN,
  "Rawat Inap": LANGKAH_TANPA_RUJUKAN,
};

export const unitSep = ({ unit }: KunjunganRecord): UnitSep =>
  unit === "Rawat Inap" || unit === "IGD" ? unit : "Rawat Jalan";

export const langkahSep = (kunjungan: KunjunganRecord): readonly LangkahSep[] => LANGKAH[unitSep(kunjungan)];

export const diagnosaKunjungan = ({ kodeICD }: KunjunganRecord) => pilihanIcd(kodeICD?.split(",")[0]?.trim());

function waktuSep(unit: UnitSep) {
  const tglSep = localYmd(new Date());
  return { tglSep, ...(unit !== "Rawat Jalan" && { asalRujukan: "2" as const, tglRujukan: tglSep, ppkRujukan: PPK_RS }) };
}

export function isianAwalSep({ patient, kunjungan, peserta, petugas }: KonteksSep): IsianSep {
  const unit = unitSep(kunjungan);
  const kosong: IsianSep = {
    rujukan: RUJUKAN_KOSONG,
    diag: null,
    sep: {
      ...BLANK_DRAFT,
      ...isianPeserta(peserta),
      ...waktuSep(unit),
      jnsPelayanan: jnsDariUnit(unit),
      noMR: patient.noRM,
      noTelp: patient.noHp ?? "",
      ppkPelayanan: PPK_RS,
      poliTujuan: { "Rawat Jalan": kunjungan.poli ?? "", IGD: "IGD", "Rawat Inap": "" }[unit],
      user: petugas,
    },
  };
  return gantiDiagnosa(kosong, diagnosaKunjungan(kunjungan));
}

export function terapkanRujukan(isian: IsianSep, kunjungan: KunjunganRecord): IsianSep {
  const { rujukan, diag, sep } = isian;
  const terisi: IsianSep = {
    ...isian,
    sep: {
      ...sep,
      ...asalRujukan(rujukan, sep),
      noRujukan: rujukan.noRujukan,
      poliTujuan: kunjungan.poli ?? sep.poliTujuan,
    },
  };
  const belumDipilih = !diag || diag.code === diagnosaKunjungan(kunjungan)?.code;
  return rujukan.diagnosa && belumDipilih ? gantiDiagnosa(terisi, rujukan.diagnosa) : terisi;
}

export function galatLangkahSep(langkah: LangkahSep, { rujukan, sep }: IsianSep, unit: UnitSep): string[] {
  if (langkah === "rujukan") return rujukanLengkap(rujukan) ? [] : ["rujukan"];
  if (langkah === "periksa") return [];
  const galat = validasiSep(sep, unit);
  return URUTAN_MEDAN.filter((m) => galat[m]);
}

export function pulihkanSep(
  draf: Draf<DrafSep> | null,
  { kunjungan, peserta }: KonteksSep,
): Pick<DrafSep, "isian" | "langkah"> | null {
  if (!draf || draf.isi.peserta.noKartu !== peserta.noKartu) return null;
  const { isian, langkah } = draf.isi;
  const sep = { ...isian.sep, ...isianPeserta(peserta) };
  if (dariHariIni(draf.pada)) return { isian: { ...isian, sep }, langkah };
  return { isian: { ...isian, sep: { ...sep, ...waktuSep(unitSep(kunjungan)) } }, langkah: langkahSep(kunjungan)[0] };
}
