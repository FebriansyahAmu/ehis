import { describe, expect, it } from "vitest";
import type { FarmasiOrder, FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import { samaIsi } from "@/lib/draf/gabungIsian";
import type { BuktiPetugasDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { bisaDiserahkan, galatBatchObat, galatPenerima, obatSiap, perluKeluar, serahKosong, susunSerah } from "./dispensing/isianSerah";
import { alergiDiResep, bisaDitelaah, butirDinilai, butirTerkunci, jawabanBerlaku, substitusiKosong, susunSubstitusi, telaahKosong } from "./telaah/isianTelaah";

const HARI_INI = "2026-12-26";

const bukti = (nomor: string): BuktiPetugasDTO => ({
  pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: nomor, sampai: "2026-12-26T02:10:00Z",
});

const obat = (ubahan: Partial<FarmasiOrderItem>): FarmasiOrderItem =>
  ({ isLASA: false, kategori: "Reguler", jumlah: 10, sudahDiganti: 0, alergi: [], efekSamping: [], saranBatch: [], batchStok: [], ...ubahan }) as FarmasiOrderItem;

const MORFIN = obat({
  id: "m", namaObat: "Morfin", kategori: "Narkotika", jumlah: 3, sudahDiganti: 1,
  saranBatch: [{ batchNo: "MOR-11", kedaluwarsa: "2027-06-30", jumlah: 2 }],
});

const resep = (ubahan: Partial<FarmasiOrder> = {}): FarmasiOrder =>
  ({
    id: "r1",
    status: "Diterima",
    tanggalLahir: "1980-01-01",
    jenisPenerima: ["Pasien", "Keluarga", "Petugas"],
    items: [obat({ id: "a", namaObat: "Panadol" }), obat({ id: "b", namaObat: "Dobutamin", isLASA: true })],
    ...ubahan,
  }) as FarmasiOrder;

describe("telaah", () => {
  it("hanya bisa diisi sesudah resep diterima dan sebelum ditelaah", () => {
    expect(bisaDitelaah(resep())).toBe(true);
    expect(bisaDitelaah(resep({ status: "Menunggu" }))).toBe(false);
    expect(bisaDitelaah(resep({ status: "Dibatalkan" }))).toBe(false);
    expect(bisaDitelaah(resep({ telaah: {} as FarmasiOrder["telaah"] }))).toBe(false);
  });

  it("kembali dianggap kosong bila centang dan substitusi dibatalkan", () => {
    const kosong = telaahKosong(resep());
    expect(kosong.lasa).toEqual({ b: false });
    expect(samaIsi({ ...kosong, substitusi: { a: undefined } }, kosong)).toBe(true);
  });

  it("menandai umur terisi hanya bila tanggal lahirnya ada", () => {
    expect(telaahKosong(resep()).jawaban.administrasi["adm-umur-jk"]).toBe(true);
    expect(telaahKosong(resep({ tanggalLahir: null })).jawaban.administrasi["adm-umur-jk"]).toBe(false);
  });

  it("mengunci butir alergi selama ada obat yang cocok dengan alergi pasien", () => {
    const cocok = resep({ items: [obat({ id: "a", namaObat: "Ampisilin", alergi: [{ allergen: "Penisilin", dasar: "golongan" }] })] });
    const dinilai = (r: FarmasiOrder) => butirDinilai("klinis", butirTerkunci(r)).map((b) => b.linkId);
    expect(alergiDiResep(cocok)).toEqual([{ itemId: "a", namaObat: "Ampisilin", allergen: "Penisilin", dasar: "golongan" }]);
    expect(dinilai(cocok)).not.toContain("klin-rotd");
    expect(dinilai(resep())).toContain("klin-rotd");
    const { jawaban } = telaahKosong(resep());
    const dicentang = { ...jawaban, klinis: { ...jawaban.klinis, "klin-rotd": true } };
    expect(jawabanBerlaku(resep(), dicentang).klinis["klin-rotd"]).toBe(true);
    expect(jawabanBerlaku(cocok, dicentang)).toEqual({ ...dicentang, klinis: { ...dicentang.klinis, "klin-rotd": false } });
  });

  it("menyusun substitusi hanya dari nama generik yang terisi", () => {
    const isian = {
      ...telaahKosong(resep()),
      substitusi: { a: { namaGenerik: " Parasetamol ", alasan: "" }, b: { namaGenerik: " ", alasan: "stok" } },
    };
    expect(susunSubstitusi(resep(), isian)).toEqual([
      { itemId: "a", namaAsli: "Panadol", namaGenerik: "Parasetamol", alasan: undefined },
    ]);
    expect([...substitusiKosong(isian)]).toEqual(["b"]);
  });
});

describe("penyerahan", () => {
  it("hanya bisa diisi sesudah telaah disetujui", () => {
    expect(bisaDiserahkan(resep({ status: "Ditelaah" }))).toBe(true);
    expect(bisaDiserahkan(resep({ status: "Dikembalikan" }))).toBe(false);
    expect(bisaDiserahkan(resep({ status: "Selesai" }))).toBe(false);
  });

  it("mewajibkan cek LASA hanya untuk obat LASA", () => {
    const [biasa, lasa] = resep().items;
    const { cek } = serahKosong(resep());
    const terperiksa = { ...cek.a, label: true, limaBenar: true };
    expect(obatSiap(biasa, cek.a)).toBe(false);
    expect(obatSiap(biasa, terperiksa)).toBe(true);
    expect(obatSiap(lasa, terperiksa)).toBe(false);
    expect(obatSiap(lasa, { ...terperiksa, lasa: true })).toBe(true);
  });

  it("menyerahkan narkotika sejumlah yang belum diambil dari troli, lengkap dengan batchnya", () => {
    const morfin = resep({ items: [MORFIN] });
    const isian = serahKosong(morfin);
    expect(perluKeluar(MORFIN)).toBe(2);
    expect(galatBatchObat(MORFIN, isian, HARI_INI)).toBeNull();
    expect(galatBatchObat(MORFIN, { ...isian, batch: {} }, HARI_INI)).not.toBeNull();
    expect(galatBatchObat(resep().items[0], isian, HARI_INI)).toBeNull();
    expect(susunSerah(morfin, { ...isian, cekGanda: true }, { pendamping: bukti("saksi"), penerima: null })).toMatchObject({
      batch: [{ itemId: "m", batchNo: "MOR-11", kedaluwarsa: "2027-06-30", jumlah: 2 }], buktiPendamping: "saksi", narDoubleCheck: true,
    });
  });

  it("meminta penerima yang jelas, dan rawat inap langsung petugas ruangan", () => {
    const { penerima } = serahKosong(resep());
    expect(galatPenerima(penerima, null)?.medan).toBe("jenis");
    expect(galatPenerima({ ...penerima, jenis: "Pasien" }, null)).toBeNull();
    expect(galatPenerima({ ...penerima, jenis: "Keluarga", nama: "Siti" }, null)?.medan).toBe("hubungan");
  });

  it("petugas ruangan harus mengonfirmasi sendiri, bukan hanya disebut namanya", () => {
    const ranap = resep({ jenisPenerima: ["Petugas"] });
    const isian = serahKosong(ranap);
    expect(isian.penerima.jenis).toBe("Petugas");
    expect(galatPenerima(isian.penerima, null)?.medan).toBe("petugas");
    expect(galatPenerima(isian.penerima, bukti("terima"))).toBeNull();
    expect(susunSerah(ranap, isian, { pendamping: null, penerima: bukti("terima") }).penerima).toEqual({ jenis: "Petugas", bukti: "terima" });
  });
});
