import type { RujukanPick } from "@/components/registration/patient/modals/daftar-kunjungan/config";
import type { SkdpPick } from "@/components/registration/patient/modals/daftar-kunjungan/sep/skdpTypes";
import { ApiError } from "@/lib/api/client";
import type { SaranDiagnosa } from "../../rujukan/PilihDiagnosa";
import { getIcdName, type IcdOption } from "../../rujukan/rujukanTypes";
import type { BpjsData, SepDraft } from "../../sep/sepTypes";

export const PPK_RS = "0107R001";

export interface IsianSep {
  rujukan: RujukanPick;
  diag: IcdOption | null;
  sep: SepDraft;
}

export interface Tolak {
  code: string;
  message: string;
  field?: string;
}

const KODE_KELAS: Record<BpjsData["kelas"], "1" | "2" | "3"> = { "Kelas I": "1", "Kelas II": "2", "Kelas III": "3" };

export const RUJUKAN_KOSONG: RujukanPick = { source: "masuk", noRujukan: "", diagnosa: null };

export const kodeKelas = ({ kelas }: BpjsData): "1" | "2" | "3" => KODE_KELAS[kelas] ?? "2";

export const pilihanIcd = (kode?: string | null, nama?: string | null): IcdOption | null =>
  kode ? { code: kode, name: nama || getIcdName(kode) } : null;

export const isianPeserta = (peserta: BpjsData) => ({
  noKartu: peserta.noKartu,
  namaPeserta: peserta.nama,
  klsRawatHak: kodeKelas(peserta),
  jenisPeserta: peserta.jenis,
});

function akibat<K extends keyof SepDraft>(lama: SepDraft, medan: K, nilai: SepDraft[K]): Partial<SepDraft> {
  switch (medan) {
    case "naikKelas":
      return nilai ? {} : { klsRawatNaik: "", pembiayaan: "", penanggungJawab: "" };
    case "pembiayaan":
      if (nilai === "1") return { penanggungJawab: "Pribadi" };
      return lama.penanggungJawab === "Pribadi" ? { penanggungJawab: "" } : {};
    case "tujuanKunj":
      return nilai === "1"
        ? { flagProcedure: lama.flagProcedure || "0", assesmentPel: "" }
        : { flagProcedure: "", kdPenunjang: "" };
    case "lakaLantas":
      return nilai === "0" ? { noLP: "", tglKejadian: "", keteranganLaka: "", suplesi: "0", noSepSuplesi: "" } : {};
    case "suplesi":
      return nilai === "0" ? { noSepSuplesi: "" } : {};
    default:
      return {};
  }
}

export const ubahMedanSep = <T extends IsianSep, K extends keyof SepDraft>(isian: T, medan: K, nilai: SepDraft[K]): T => ({
  ...isian,
  sep: { ...isian.sep, [medan]: nilai, ...akibat(isian.sep, medan, nilai) },
});

export const gantiDiagnosa = <T extends IsianSep>(isian: T, diag: IcdOption | null): T => ({
  ...isian,
  diag,
  sep: { ...isian.sep, diagAwal: diag?.code ?? "" },
});

export function pakaiSkdp<T extends IsianSep>(isian: T, surat: SkdpPick | null): T {
  if (!surat) return ubahMedanSep(isian, "skdpNoSurat", "");
  const { sep } = isian;
  const terisi = {
    ...isian,
    sep: {
      ...sep,
      skdpNoSurat: surat.noReferensi ?? "",
      skdpKodeDPJP: surat.kodeDokter ?? sep.skdpKodeDPJP,
      ...(surat.source === "kontrol" && { ppkRujukan: sep.ppkPelayanan, asalRujukan: "2" as const }),
    },
  };
  const diag = isian.diag ? null : pilihanIcd(surat.diagAwalKode, surat.diagAwalNama);
  return diag ? gantiDiagnosa(terisi, diag) : terisi;
}

export function saranDiagnosa({ diagnosa }: RujukanPick, lain: IcdOption | null, sumberLain: string): SaranDiagnosa[] {
  return [
    ...(diagnosa ? [{ opsi: diagnosa, sumber: "rujukan" }] : []),
    ...(lain && lain.code !== diagnosa?.code ? [{ opsi: lain, sumber: sumberLain }] : []),
  ];
}

export function bacaGalatKirim(galat: unknown, pesanUmum: string): { tolak: Tolak | null; pesan: string } {
  if (!(galat instanceof ApiError)) return { tolak: null, pesan: pesanUmum };
  const tolak = (galat.details as { sepReject?: Tolak } | undefined)?.sepReject ?? null;
  const medan = galat.fieldErrors().map((f) => f.message).join(", ");
  return { tolak, pesan: medan ? `${galat.message}: ${medan}` : galat.message };
}
