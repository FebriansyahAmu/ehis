import { describe, expect, it } from "vitest";
import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import type { SpriDTO } from "@/lib/schemas/disposisi/disposisi";
import { dariSpri, keRevisi, peringatanDpjp, perubahanSpri, tujuanSpri } from "./revisiSpri";

const SPRI = {
  dpjpPegawaiId: "p-1", dpjpNama: "dr. Budi, Sp.PD", smfSpesialistik: "Penyakit Dalam (Sp.PD)", poliKode: "INT", poliNama: "Penyakit Dalam",
  tglRencanaRawat: "2026-12-30", jenisPerawatan: "Perawatan Biasa", indikasi: "Observasi", keterangan: null,
} as SpriDTO;

const dokter = (pegawaiId: string, nama: string, spesialistik: string | null): DpjpTersediaDTO => ({
  dokterId: `d-${pegawaiId}`, pegawaiId, nama, spesialisKode: "Umum", spesialistik, aktif: true, kodeBpjs: null,
});
const BUDI = dokter("p-1", "dr. Budi, Sp.PD", "Penyakit Dalam (Sp.PD)");
const SARI = dokter("p-2", "dr. Sari, Sp.A", "Anak (Sp.A)");

const beda = (spri: SpriDTO, pilihan: DpjpTersediaDTO | undefined, ubahan = {}) =>
  perubahanSpri(spri, { ...dariSpri(spri), ...ubahan }, tujuanSpri(spri, pilihan));

describe("perubahanSpri", () => {
  it("kosong bila tidak ada yang diubah, juga selama daftar dokter belum dimuat", () => {
    expect(beda(SPRI, BUDI)).toEqual([]);
    expect(beda(SPRI, undefined)).toEqual([]);
    expect(beda(SPRI, BUDI, { indikasi: "Observasi ", keterangan: "  " })).toEqual([]);
  });

  it("mengganti DPJP ikut mengganti poli tujuan", () => {
    expect(beda(SPRI, SARI, { dpjpPegawaiId: "p-2" })).toEqual([
      { medan: "DPJP", dari: "dr. Budi, Sp.PD", ke: "dr. Sari, Sp.A" },
      { medan: "Poli tujuan", dari: "Penyakit Dalam (INT)", ke: "Anak (ANA)" },
    ]);
  });

  it("menawarkan poli yang dulu kosong sesudah spesialistik dokternya diisi", () => {
    const tanpaPoli = { ...SPRI, smfSpesialistik: null, poliKode: null, poliNama: null };
    expect(beda(tanpaPoli, BUDI)).toEqual([{ medan: "Poli tujuan", dari: "belum ada", ke: "Penyakit Dalam (INT)" }]);
  });

  it("menyebut isian lain yang berubah", () => {
    const hasil = beda(SPRI, BUDI, { tglRencanaRawat: "2027-01-02", jenisPerawatan: "ICU", indikasi: "Sepsis", keterangan: "Segera" });
    expect(hasil.map((p) => p.medan)).toEqual(["Tanggal rencana rawat", "Jenis perawatan", "Indikasi rawat inap", "Keterangan"]);
  });
});

describe("peringatanDpjp", () => {
  const BPJS = { ...SPRI, noKartu: "0001" };
  const peringatan = (spri: SpriDTO, daftar: DpjpTersediaDTO[] | null) => {
    const isian = dariSpri(spri);
    const dipilih = daftar?.find((d) => d.aktif && d.pegawaiId === isian.dpjpPegawaiId);
    return peringatanDpjp(spri, isian, tujuanSpri(spri, dipilih), daftar).map((p) => p.split(/[.,]/)[0]);
  };
  const TAK_TERTAUT = "Nama dokter di SPRI ini tidak tertaut ke data dokter";

  it("menyebut id yang kosong dan id yang tidak ada di data dokter", () => {
    expect(peringatan({ ...SPRI, dpjpPegawaiId: null }, null)).toEqual([TAK_TERTAUT]);
    expect(peringatan({ ...SPRI, dpjpPegawaiId: "d-p-1" }, [BUDI])).toEqual([TAK_TERTAUT]);
    expect(peringatan(SPRI, null)).toEqual([]);
    expect(peringatan(SPRI, [BUDI])).toEqual([]);
  });

  it("menyebut dokter yang sudah tidak aktif", () => {
    expect(peringatan(SPRI, [{ ...BUDI, aktif: false }])).toEqual(["Dokter ini sudah tidak aktif di data dokter"]);
  });

  it("kode dan poli BPJS hanya diperiksa untuk peserta BPJS", () => {
    const umum = { ...BUDI, spesialistik: null };
    expect(peringatan(SPRI, [umum])).toEqual([]);
    expect(peringatan(BPJS, [umum])).toEqual(["Poli tujuan akan dikirim kosong ke BPJS", "Dokter ini belum punya kode DPJP BPJS"]);
    expect(peringatan(BPJS, [{ ...BUDI, kodeBpjs: "77" }])).toEqual([]);
  });
});

describe("keRevisi", () => {
  it("tidak mengirim id dokter kosong", () => {
    expect(keRevisi(dariSpri({ ...SPRI, dpjpPegawaiId: null }), 3)).toMatchObject({ dpjpPegawaiId: undefined, version: 3 });
  });
});
