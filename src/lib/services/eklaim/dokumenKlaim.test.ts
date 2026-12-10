import { describe, expect, it } from "vitest";
import { buatPdf } from "@/lib/pdf/pdfSederhana";
import { pilihResume, susunCppt, susunLab, susunResume, susunSep, susunTagihan, susunTriase, type LabSumber, type ResumeSumber, type SepCetakSumber } from "./dokumenKlaim";

const w = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const f = { waktu: (x: Date) => w.format(x), tanggal: (x: Date) => w.format(x), rp: (n: number) => `Rp ${new Intl.NumberFormat("id-ID").format(n)}` };
const id = { nama: "Budi", noRm: "26060001", jenisKelamin: "Laki-laki", umur: "55 th", noSep: "0301R0011226V000123", rawat: "Rawat inap", dpjp: null };

const resume = (kunjunganId: string, iso: string, tte = false): ResumeSumber => ({
  kunjunganId,
  createdAt: new Date(iso),
  asalMasuk: "IGD",
  tanggalMasukIgd: "",
  diagnosisIgd: "",
  kondisiMasuk: "",
  kondisiPulang: "Membaik",
  ringkasanKlinis: "Dirawat 5 hari.",
  pencatat: "dr. Andi",
  tteSignedBy: tte ? "dr. Andi" : null,
  tteSignedAt: tte ? new Date(iso) : null,
  dataKlinis: null,
});

const lab = (validated: boolean): LabSumber => ({
  createdAt: new Date("2026-12-01T03:00:00Z"),
  prioritas: "Rutin",
  labNama: "Lab",
  items: [{ namaTes: "Darah lengkap" }],
  results: validated
    ? [{ analis: "Sari", catatan: null, validator: "dr. B", catatanValidator: null, validatedAt: new Date("2026-12-01T05:00:00Z"), values: [{ nama: "Hb", nilai: "12", satuan: "g/dL", rujukanStr: "13-17", flag: "L", kategori: "Hematologi" }] }]
    : [],
});

const sep = (ubah: Partial<SepCetakSumber> = {}): SepCetakSumber => ({
  status: "Terbit",
  deletedAt: null,
  noSep: "0301R0011226V000123",
  noKartu: "0000000000001",
  tglSep: new Date("2026-12-01T00:00:00Z"),
  ppkPelayanan: "0301R001",
  jnsPelayanan: "RawatInap",
  klsRawatHak: "2",
  noMr: null,
  naikKelas: false,
  klsRawatNaik: null,
  pembiayaan: null,
  penanggungJawab: null,
  tujuanKunj: "Normal",
  flagProcedure: null,
  kdPenunjang: null,
  assesmentPel: null,
  poliEksekutif: false,
  poliTujuan: null,
  diagAwal: "I50.0",
  lakaLantas: "BKLL",
  penjamin: null,
  noLp: null,
  tglKejadian: null,
  keteranganLaka: null,
  suplesi: false,
  noSepSuplesi: null,
  cob: false,
  katarak: false,
  skdpNoSurat: "SPRI-001",
  noTelp: null,
  catatan: null,
  rujukan: null,
  kunjungan: { poli: null, penjaminTipe: "BPJS_Non_PBI", diagnosaMasuk: null, pasien: { noRm: "26060001", tanggalLahir: new Date("1971-05-01T00:00:00Z") } },
  ...ubah,
});
const ctxSep = { id, f, rsNama: "RS Uji", diagAwalNama: "Gagal jantung kongestif" };

describe("susun dokumen berkas klaim", () => {
  it("SEP: terbit → tersedia & wajib; batal/belum terbit → belum_siap; tidak ada → tidak_ada", () => {
    const h = susunSep(sep(), ctxSep);
    expect(h).toMatchObject({ status: "tersedia", wajib: true });
    expect(h.ringkas).toContain("Kelas II");
    const teks = JSON.stringify(h.isi);
    expect(teks).toContain("I50.0 (Gagal jantung kongestif)");
    expect(teks).toContain("RS Uji"); // faskes perujuk internal = RS sendiri
    expect(teks).not.toContain("Jaminan kecelakaan");
    expect(susunSep(sep({ status: "Batal" }), ctxSep)).toMatchObject({ status: "belum_siap", wajib: true });
    expect(susunSep(sep({ status: "Draft", noSep: null }), ctxSep).status).toBe("belum_siap");
    expect(susunSep(null, ctxSep)).toMatchObject({ status: "tidak_ada", wajib: true });
  });

  it("SEP: naik kelas, rujukan luar & jaminan kecelakaan ikut tercetak", () => {
    const h = susunSep(
      sep({
        naikKelas: true,
        klsRawatNaik: "2",
        pembiayaan: "1",
        lakaLantas: "KLL_KK",
        penjamin: "1,2",
        noLp: "LP/12/2026",
        rujukan: { noRujukan: "R-1", tglRujukan: null, ppkRujukan: "0101P001", diagnosaKode: "I50.0", diagnosaNama: "CHF (rujukan)", poliTujuan: "JAN" },
      }),
      ctxSep,
    );
    const teks = JSON.stringify(h.isi);
    expect(teks).toContain("VIP");
    expect(teks).toContain("0101P001");
    expect(teks).toContain("I50.0 (CHF (rujukan))");
    expect(teks).toContain("Jasa Raharja, BPJS Ketenagakerjaan");
    expect(h.ringkas).toContain("jaminan kecelakaan");
    expect(susunSep(sep(), ctxSep).isi).toEqual(susunSep(sep(), ctxSep).isi); // deterministik → sidik stabil
  });

  it("resume: kunjungan utama didahulukan, revisi terbaru; tanpa TTE ditandai", () => {
    const a = resume("utama", "2026-12-04T03:00:00Z");
    const b = resume("lain", "2026-12-05T03:00:00Z", true);
    expect(pilihResume([b, a], "utama")).toBe(a);
    const h = susunResume(a, { id, f, diagnosa: [], prosedur: [] });
    expect(h.status).toBe("tersedia");
    expect(h.isi?.tteStatus).toBe("tanpa_tte");
    expect(susunResume(null, { id, f, diagnosa: [], prosedur: [] }).status).toBe("tidak_ada");
  });

  it("lab: hanya hasil tervalidasi yang ikut; semua belum divalidasi → belum_siap", () => {
    expect(susunLab([lab(true), lab(false)], { id, f }).ringkas).toContain("1 belum divalidasi");
    expect(susunLab([lab(false)], { id, f }).status).toBe("belum_siap");
    expect(susunLab([], { id, f })).toMatchObject({ status: "tidak_ada", wajib: false });
  });

  it("wajib mengikuti episode: CPPT untuk rawat inap, triase bila lewat IGD", () => {
    expect(susunCppt([], { id, f, rawatInap: true }).wajib).toBe(true);
    expect(susunCppt([], { id, f, rawatInap: false }).wajib).toBe(false);
    expect(susunTriase(null, { id, f, lewatIgd: false })).toMatchObject({ status: "tidak_ada", wajib: false });
    expect(susunTriase(null, { id, f, lewatIgd: true })).toMatchObject({ status: "tidak_ada", wajib: true });
  });

  it("isi deterministik (sidik stabil) dan menjadi PDF yang sah", () => {
    const h = susunTagihan(
      [{ noKunjungan: "K1", unit: "RawatInap", noInvoice: null, lifecycle: "Draft", items: [{ tanggalISO: "2026-12-01T05:00:00Z", nama: "Kamar", kategori: "Akomodasi", qty: 2, satuan: "hari", hargaSatuan: 350000 }], subtotal: 700000, diskonInvoice: 0, grandTotal: 700000, dibayar: 0, sisa: 700000, payments: [] }],
      { id, f },
    );
    expect(JSON.stringify(h.isi)).toBe(JSON.stringify(susunTagihan([{ noKunjungan: "K1", unit: "RawatInap", noInvoice: null, lifecycle: "Draft", items: [{ tanggalISO: "2026-12-01T05:00:00Z", nama: "Kamar", kategori: "Akomodasi", qty: 2, satuan: "hari", hargaSatuan: 350000 }], subtotal: 700000, diskonInvoice: 0, grandTotal: 700000, dibayar: 0, sisa: 700000, payments: [] }], { id, f }).isi));
    const pdf = buatPdf({ judul: h.isi!.judul, kop: { nama: "RS", baris: [] }, blok: h.isi!.blok, kaki: "uji" });
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(susunTagihan([], { id, f }).status).toBe("tidak_ada");
  });
});
