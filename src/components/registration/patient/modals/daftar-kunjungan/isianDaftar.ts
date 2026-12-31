import { sekarang } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanWaktu";
import {
  gantiDiagnosa, isianPeserta, kodeKelas, pilihanIcd, PPK_RS, RUJUKAN_KOSONG, type IsianSep,
} from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/isianSep";
import type { PenjaminType } from "@/components/registration/kunjungan/Tabs/penjamin/penjaminConfig";
import { URUTAN_MEDAN, validasiSep } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/terbitSepTypes";
import { BLANK_DRAFT, type BpjsData } from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import type { PatientMaster, TipePenjamin } from "@/lib/data";
import { jenisDraf, type Draf } from "@/lib/draf/simpananDraf";
import { halanganDaftar } from "@/lib/pasien/kelengkapan";
import type { BedDitahanDTO } from "@/lib/schemas/disposisi/disposisi";
import { localYmd } from "@/lib/time/localTime";
import type { BatasDaftar } from "../../batasDaftar";
import {
  CARA_MASUK, HAK_TO_RIKELAS, UNIT_API, isBpjs,
  type KelasDecision, type KunjunganForm, type LangkahDaftar, type PenjaminForm, type SpriDpjpHint, type UnitDaftar,
} from "./config";
import { asalRujukan } from "./daftarKunjunganApi";
import { bisaPilihTanggal, mendatang, pindahTanggal, tanggalPertama, waktuPertama } from "./tanggalBooking";
import {
  URUTAN_KUNJUNGAN, dpjpWajib, rujukanLengkap, validasiKelas, validasiKunjungan, validasiPenjamin,
} from "./validasiDaftar";

export interface IsianDaftar extends IsianSep {
  form: KunjunganForm;
  penjamin: PenjaminForm;
  peserta: BpjsData | null;
  terbitSep: boolean;
  kelas: KelasDecision | null;
}

export interface KonteksDaftar {
  patient: PatientMaster;
  petugas: string;
  batas: BatasDaftar;
  kodebooking?: string;
  initial?: Partial<KunjunganForm>;
  spri?: SpriDpjpHint;
}

export interface DrafDaftar {
  isian: IsianDaftar;
  langkah: LangkahDaftar;
  kodebooking?: string;
}

export const DRAF_DAFTAR = jenisDraf<DrafDaftar>("daftar-kunjungan", "Pendaftaran kunjungan");
export const JUDUL_BUANG_DAFTAR = "Buang isian pendaftaran kunjungan?";

export const subjekDaftar = (pasienId: string, spriId?: string | null): string =>
  spriId ? `${pasienId}:${spriId}` : pasienId;

export function jenisDariPasien({ penjamin: { tipe, nama } }: PatientMaster): PenjaminType {
  if (isBpjs(tipe)) return "bpjs-jkn";
  if (tipe === "Umum") return "umum";
  return /ketenagakerjaan|naker/i.test(nama ?? "") ? "bpjs-naker" : "asuransi";
}

function penjaminAwal(patient: PatientMaster): PenjaminForm {
  const { tipe, nama, kelas, noPolis } = patient.penjamin;
  const jenis = jenisDariPasien(patient);
  return {
    jenis,
    tipe,
    nama: jenis === "asuransi" ? (nama ?? "") : "",
    kelas: (kelas ?? "") as PenjaminForm["kelas"],
    noPolis: jenis === "asuransi" ? (noPolis ?? "") : "",
    kpj: jenis === "bpjs-naker" ? (noPolis ?? "") : "",
  };
}

const PILIHAN_UNIT = {
  triase: null, triaseId: undefined, triaseKet: undefined, poli: "", poliRuanganId: "", paketId: undefined, paketNama: undefined,
  ruanganId: "", ruanganNama: "", kelasKamar: "", bedId: "", bedNama: "", dpjpId: "", dpjpNama: "", dokterPoliAda: undefined,
} as const;

export const letakDitahan = (bed: BedDitahanDTO | null | undefined): Partial<KunjunganForm> =>
  bed ? { ruanganId: bed.ruanganId, ruanganNama: bed.ruanganNama, kelasKamar: bed.kelas, bedId: bed.bedId, bedNama: bed.bedKode } : {};

export function isianAwal({ patient, petugas, batas, initial, spri }: KonteksDaftar): IsianDaftar {
  const unit = initial?.unit ?? "Rawat Jalan";
  const kosong: IsianDaftar = {
    form: {
      unit,
      ...waktuPertama(unit, batas.mulaiBesok),
      caraMasuk: CARA_MASUK[unit][0],
      keluhan: "",
      ...PILIHAN_UNIT,
      ...initial,
      ...letakDitahan(spri?.bed),
    },
    penjamin: penjaminAwal(patient),
    peserta: null,
    terbitSep: true,
    kelas: null,
    rujukan: RUJUKAN_KOSONG,
    diag: null,
    sep: {
      ...BLANK_DRAFT,
      noMR: patient.noRM,
      noTelp: patient.noHp ?? "",
      ppkPelayanan: PPK_RS,
      skdpNoSurat: spri?.noReferensi ?? "",
      user: petugas,
    },
  };
  return gantiDiagnosa(kosong, pilihanIcd(spri?.diagKode, spri?.diagNama));
}

export const gantiUnit = (form: KunjunganForm, unit: UnitDaftar, mulaiBesok: boolean, kini = sekarang()): KunjunganForm => ({
  ...form,
  ...pindahTanggal(form, tanggalPertama(unit, mulaiBesok, kini), kini),
  ...PILIHAN_UNIT,
  unit,
  caraMasuk: CARA_MASUK[unit][0],
});

function tipePenjamin(jenis: PenjaminType, peserta: BpjsData | null, tersimpan: TipePenjamin): TipePenjamin {
  if (jenis === "umum") return "Umum";
  if (jenis === "asuransi") return tersimpan === "Jamkesda" ? "Jamkesda" : "Asuransi";
  if (jenis === "bpjs-naker") return "Asuransi";
  if (peserta) return peserta.jenis === "PBI" ? "BPJS_PBI" : "BPJS_Non_PBI";
  return isBpjs(tersimpan) ? tersimpan : "BPJS_Non_PBI";
}

export const gantiJenis = (isian: IsianDaftar, jenis: PenjaminType, tersimpan: TipePenjamin): IsianDaftar => ({
  ...isian,
  penjamin: { ...isian.penjamin, jenis, tipe: tipePenjamin(jenis, isian.peserta, tersimpan) },
});

export function pakaiPeserta(isian: IsianDaftar, peserta: BpjsData | null): IsianDaftar {
  if (!peserta) return { ...isian, peserta };
  return {
    ...isian,
    peserta,
    penjamin: { ...isian.penjamin, tipe: tipePenjamin("bpjs-jkn", peserta, isian.penjamin.tipe), kelas: kodeKelas(peserta) },
    sep: { ...isian.sep, ...isianPeserta(peserta) },
  };
}

const RAWAT_TANPA_NAIK_KELAS = { naikKelas: false, klsRawatNaik: "", pembiayaan: "", penanggungJawab: "" } as const;
const POLI_SEP: Record<UnitDaftar, (form: KunjunganForm) => string> = {
  "Rawat Jalan": ({ poli }) => poli,
  IGD: () => "IGD",
  "Rawat Inap": () => "",
};

export function turunkanSep(isian: IsianDaftar): IsianDaftar {
  const { form, rujukan, diag, sep } = isian;
  const rj = form.unit === "Rawat Jalan";
  const ri = form.unit === "Rawat Inap";
  const terisi: IsianDaftar = {
    ...isian,
    sep: {
      ...sep,
      jnsPelayanan: ri ? "1" : "2",
      tglSep: form.tanggal,
      poliTujuan: POLI_SEP[form.unit](form),
      ...(!ri && RAWAT_TANPA_NAIK_KELAS),
      ...(rj
        ? { noRujukan: rujukan.noRujukan, ...asalRujukan(rujukan, sep) }
        : { noRujukan: "", asalRujukan: "2", tglRujukan: form.tanggal, ppkRujukan: PPK_RS }),
    },
  };
  const beda = rj && rujukan.diagnosa && diag?.code !== rujukan.diagnosa.code;
  return beda ? gantiDiagnosa(terisi, rujukan.diagnosa) : terisi;
}

const kunciKelas = ({ form, penjamin }: IsianDaftar): string => [penjamin.jenis, penjamin.kelas, form.kelasKamar].join("|");

export const jagaKelas = (lama: IsianDaftar, baru: IsianDaftar): IsianDaftar =>
  kunciKelas(lama) === kunciKelas(baru) ? baru : { ...baru, kelas: null };

export function turunkan({ form, penjamin, terbitSep }: IsianDaftar) {
  const bpjs = penjamin.jenis === "bpjs-jkn";
  const perluRujukan = bpjs && form.unit === "Rawat Jalan";
  const booking = mendatang(form);
  const adaSep = bpjs && terbitSep && !booking;
  const hakKelas = bpjs && penjamin.kelas ? HAK_TO_RIKELAS[penjamin.kelas] : "";
  const langkah: LangkahDaftar[] = [
    "kunjungan",
    "penjamin",
    ...(perluRujukan ? (["rujukan"] as const) : []),
    ...(adaSep ? (["sep"] as const) : []),
    "periksa",
  ];
  return {
    bpjs,
    perluRujukan,
    booking,
    adaSep,
    langkah,
    hakKelas,
    kelasBeda: form.unit === "Rawat Inap" && hakKelas !== "" && form.kelasKamar !== "" && hakKelas !== form.kelasKamar,
  };
}

export function galatLangkah(langkah: LangkahDaftar, isian: IsianDaftar, konteks: KonteksDaftar): string[] {
  const { form, penjamin, peserta, rujukan, sep, kelas } = isian;
  switch (langkah) {
    case "kunjungan": {
      const { kelengkapan } = konteks.patient;
      const dataKurang = kelengkapan && halanganDaftar(UNIT_API[form.unit], kelengkapan) !== null;
      const galat = validasiKunjungan(form, dpjpWajib(form, konteks.kodebooking !== undefined));
      return [...(dataKurang ? ["kelengkapan"] : []), ...URUTAN_KUNJUNGAN.filter((m) => galat[m])];
    }
    case "penjamin": {
      const galat = validasiPenjamin(penjamin, peserta);
      return [...(galat.peserta ? ["kartu"] : []), ...(galat.asuransi ? ["asuransi"] : [])];
    }
    case "rujukan":
      return rujukanLengkap(rujukan) ? [] : ["rujukan"];
    case "sep": {
      const galat = validasiSep(sep, form.unit);
      return URUTAN_MEDAN.filter((m) => galat[m]);
    }
    case "periksa":
      if (!validasiKelas(turunkan(isian).kelasBeda, kelas)) return [];
      return [kelas?.titipan ? "alasanTitipan" : "kelas"];
  }
}

export const potret = (isian: IsianDaftar): string =>
  JSON.stringify({ ...isian, form: { ...isian.form, dokterPoliAda: undefined } });

function sesuaikanForm(lama: DrafDaftar, konteks: KonteksDaftar, kini: ReturnType<typeof sekarang>): KunjunganForm {
  const { kodebooking, initial, batas, spri } = konteks;
  const denganNomor = kodebooking !== undefined;
  let { form } = lama.isian;
  if (spri?.bed && form.unit === "Rawat Inap" && form.bedId !== spri.bed.bedId) form = { ...form, dpjpId: "", dpjpNama: "", ...letakDitahan(spri.bed) };
  if ((denganNomor || batas.alasanUnitTerkunci) && form.unit !== "Rawat Jalan") {
    form = gantiUnit(form, "Rawat Jalan", batas.mulaiBesok, kini);
  }
  if (denganNomor && kodebooking !== lama.kodebooking) {
    const pindahPoli = initial?.poliRuanganId !== undefined && initial.poliRuanganId !== form.poliRuanganId;
    form = { ...form, ...(pindahPoli && PILIHAN_UNIT), ...initial };
  }
  const pertama = tanggalPertama(form.unit, batas.mulaiBesok, kini);
  const berlaku = bisaPilihTanggal(form.unit, denganNomor) ? form.tanggal >= pertama : form.tanggal === pertama;
  return berlaku ? form : { ...form, ...waktuPertama(form.unit, batas.mulaiBesok, kini) };
}

export function pulihkan(
  { isi, pada }: Draf<DrafDaftar>,
  konteks: KonteksDaftar,
  kini = sekarang(),
): Pick<DrafDaftar, "isian" | "langkah"> {
  const form = sesuaikanForm(isi, konteks, kini);
  const hariIni = localYmd(new Date(pada)) === kini.ymd;
  const isian = { ...isi.isian, form, peserta: hariIni ? isi.isian.peserta : null };
  if (form !== isi.isian.form) return { isian, langkah: "kunjungan" };
  const { langkah } = turunkan(isian);
  const sebelumnya = langkah.slice(0, Math.max(langkah.indexOf(isi.langkah), 0));
  const terhenti = sebelumnya.find((l) => galatLangkah(l, isian, konteks).length > 0);
  return { isian, langkah: terhenti ?? (langkah.includes(isi.langkah) ? isi.langkah : "kunjungan") };
}
