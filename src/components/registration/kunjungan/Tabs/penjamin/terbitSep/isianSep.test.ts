import { describe, expect, it } from "vitest";
import { BLANK_DRAFT } from "../../sep/sepTypes";
import { gantiDiagnosa, pakaiSkdp, pilihanIcd, RUJUKAN_KOSONG, ubahMedanSep, type IsianSep } from "./isianSep";

const isian = (sep: Partial<IsianSep["sep"]> = {}): IsianSep => ({
  rujukan: RUJUKAN_KOSONG, diag: null, sep: { ...BLANK_DRAFT, ...sep },
});

describe("ubahMedanSep", () => {
  it("mengosongkan rincian naik kelas saat naik kelas dibatalkan", () => {
    const naik = isian({ naikKelas: true, klsRawatNaik: "1", pembiayaan: "2", penanggungJawab: "PT A" });
    expect(ubahMedanSep(naik, "naikKelas", false).sep).toMatchObject({
      naikKelas: false, klsRawatNaik: "", pembiayaan: "", penanggungJawab: "",
    });
  });

  it("mengisi penanggung jawab Pribadi dan menariknya lagi saat pembiayaan berganti", () => {
    const pribadi = ubahMedanSep(isian(), "pembiayaan", "1");
    expect(pribadi.sep.penanggungJawab).toBe("Pribadi");
    expect(ubahMedanSep(pribadi, "pembiayaan", "3").sep.penanggungJawab).toBe("");
    expect(ubahMedanSep(isian({ penanggungJawab: "PT A" }), "pembiayaan", "3").sep.penanggungJawab).toBe("PT A");
  });

  it("menukar isian prosedur dan asesmen mengikuti tujuan kunjungan", () => {
    const prosedur = ubahMedanSep(isian({ assesmentPel: "2" }), "tujuanKunj", "1");
    expect(prosedur.sep).toMatchObject({ flagProcedure: "0", assesmentPel: "" });
    expect(ubahMedanSep(ubahMedanSep(prosedur, "kdPenunjang", "7"), "tujuanKunj", "0").sep).toMatchObject({
      flagProcedure: "", kdPenunjang: "",
    });
  });

  it("mengosongkan rincian kecelakaan dan suplesi", () => {
    const laka = isian({ lakaLantas: "1", noLP: "LP1", tglKejadian: "2026-12-24", suplesi: "1", noSepSuplesi: "S1" });
    expect(ubahMedanSep(laka, "suplesi", "0").sep.noSepSuplesi).toBe("");
    expect(ubahMedanSep(laka, "lakaLantas", "0").sep).toMatchObject({ noLP: "", tglKejadian: "", suplesi: "0", noSepSuplesi: "" });
  });
});

describe("pakaiSkdp", () => {
  const surat = { noReferensi: "SK1", source: "kontrol", dokterNama: "", tglLabel: "", info: "", kodeDokter: "D1", diagAwalKode: "I10" } as const;

  it("surat kontrol menjadikan rumah sakit ini perujuk dan mengisi diagnosa yang masih kosong", () => {
    const hasil = pakaiSkdp(isian({ ppkPelayanan: "RS1" }), surat);
    expect(hasil.sep).toMatchObject({ skdpNoSurat: "SK1", skdpKodeDPJP: "D1", ppkRujukan: "RS1", asalRujukan: "2", diagAwal: "I10" });
    expect(hasil.diag?.code).toBe("I10");
  });

  it("tidak menimpa diagnosa yang sudah dipilih", () => {
    const terisi = gantiDiagnosa(isian(), pilihanIcd("J18", "Pneumonia"));
    expect(pakaiSkdp(terisi, surat).diag?.code).toBe("J18");
  });

  it("melepas nomor surat saat pilihan dibatalkan", () => {
    expect(pakaiSkdp(isian({ skdpNoSurat: "SK1" }), null).sep.skdpNoSurat).toBe("");
  });
});
