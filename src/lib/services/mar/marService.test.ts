import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  kunjungan: vi.fn(),
  resep: vi.fn(),
  listEntries: vi.fn(),
  listDosis: vi.fn(),
  jamShift: vi.fn(),
  createEntry: vi.fn(),
  findKiriman: vi.fn(),
  terima: vi.fn(),
  acuan: vi.fn(),
  tempat: vi.fn(),
  sesuaikan: vi.fn(),
  catatCairan: vi.fn(),
  batalkanCairan: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: palsu.kunjungan, kunci: async () => {} }));
vi.mock("@/lib/dal/mar/marDal", () => palsu);
vi.mock("@/lib/dal/intakeOutput/intakeOutputDal", () => ({ createEntries: palsu.catatCairan, batalkanEntry: palsu.batalkanCairan }));
vi.mock("@/lib/dal/resep/resepDal", () => ({ listUntukMar: palsu.resep }));
vi.mock("@/lib/dal/master/rsProfilDal", () => ({ obatBerhentiOtomatis: async () => null, jamShift: palsu.jamShift }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));
vi.mock("@/lib/services/obat/acuanObatService", () => ({ acuanObatService: { peta: palsu.acuan } }));
vi.mock("./stokRuanganService", () => ({ stokRuanganService: { daftar: vi.fn(), pilih: palsu.tempat, sesuaikan: palsu.sesuaikan } }));
vi.mock("@/lib/services/petugasKedua/petugasKeduaService", () => ({
  listPetugasKedua: vi.fn(),
  VERIFIKATOR_OBAT: {},
  petugasKeduaService: { konfirmasi: vi.fn(), terima: palsu.terima },
  petugasKeduaWajib: (_syarat: object, keperluan: string) => new Error(`wajib mengonfirmasi ${keperluan}`),
}));

import type { Actor } from "@/lib/auth/actor";
import type { MarEntryInput } from "@/lib/schemas/mar/mar";
import { parseClientDateTime, rsJamDinding } from "@/lib/time/rsTime";
import { makeMarService } from "./marService";

const pukul = (jam: string) => parseClientDateTime(`2026-12-26T${jam}`) as Date;
const PERAWAT = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const obat = (ubahan: object = {}) => ({
  id: "i-1", kodeObat: "OB-1", namaObat: "Furosemid", dosis: "20 mg", rute: "IV", signa: "3×1", isHAM: false, durasiHari: 3,
  kategori: "Reguler", instruksi: [], dihentikanAt: null, dihentikanOleh: null, alasanHenti: null, catatanHenti: null, ...ubahan,
});
const resep = (ubahan: object = {}, item: object = {}) => ({
  id: "r-1", status: "Selesai", createdAt: pukul("06:00"), updatedAt: pukul("07:00"), telaahs: [], dispensings: [{ createdAt: pukul("07:00") }],
  items: [obat(item)], ...ubahan,
});
const PAGI: MarEntryInput = {
  resepItemId: "i-1", tanggal: "2026-12-26", shift: "Pagi", jadwal: "08:00", status: "Diberikan", waktuPemberian: "08:05", catatan: undefined,
};

const CATATAN_DEWI = { ...PAGI, id: "m-0", perawat: "Ns. Dewi", batch: [], cairan: [] };

const layanan = makeMarService({ clock: { now: () => pukul("10:00") } });
const catat = (ubahan: Partial<MarEntryInput> = {}) => layanan.addEntry("k-1", { ...PAGI, ...ubahan }, PERAWAT, "m-1");
const tersimpan = () => palsu.createEntry.mock.calls[0]?.[0];

beforeEach(() => {
  vi.resetAllMocks();
  palsu.kunjungan.mockResolvedValue({ id: "k-1", ruanganId: "ruang-1" });
  palsu.listDosis.mockResolvedValue([]);
  palsu.listEntries.mockResolvedValue([]);
  palsu.createEntry.mockImplementation(async (d: object) => ({ ...d, batch: [], cairan: [] }));
  palsu.tempat.mockResolvedValue(null);
  palsu.acuan.mockResolvedValue(new Map([["OB-1", { satuan: "Ampul", kelompok: "Kardiovaskular" }]]));
  palsu.terima.mockResolvedValue({ pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" });
});

describe("obat yang belum diserahkan Farmasi", () => {
  it("wajib menyebut asal obatnya, dan asalnya tersimpan", async () => {
    palsu.resep.mockResolvedValue([resep({ status: "Diterima", dispensings: [] })]);
    await expect(catat()).rejects.toThrow("belum diserahkan Farmasi");
    await expect(catat({ sumberObat: "TroliEmergensi" })).rejects.toThrow("Isi berapa ampul");
    await catat({ sumberObat: "TroliEmergensi", jumlah: 2 });
    expect(tersimpan()).toMatchObject({ sumberObat: "TroliEmergensi", status: "Diberikan", jumlah: 2 });
  });

  it("obat dari troli terdaftar menyimpan troli dan batchnya, lalu stoknya disesuaikan", async () => {
    palsu.resep.mockResolvedValue([resep({ status: "Diterima", dispensings: [] }, { kategori: "Narkotika" })]);
    palsu.tempat.mockResolvedValue({ id: "t-1", nama: "Troli Melati" });
    const dariTroli = { sumberObat: "TroliEmergensi", tempatId: "t-1", jumlah: 1, sisa: { jenis: "Habis" } } as const;
    await expect(catat(dariTroli)).rejects.toThrow("nomor batch");
    const batch = { batchNo: "FNT-1", kedaluwarsa: "2027-05-31" };
    await expect(catat({ ...dariTroli, batch })).resolves.toMatchObject({ tempat: { id: "t-1", nama: "Troli Melati" }, batch });
    expect(palsu.sesuaikan.mock.calls[0][0]).toMatchObject({ entri: { id: "m-1", tempatId: "t-1", jumlah: 1 }, sebelumnya: null, batch });
  });

  it("tidak ditanya bila sudah diserahkan atau obatnya tidak diberikan", async () => {
    palsu.resep.mockResolvedValue([resep()]);
    await catat({ jumlah: 2 });
    expect(tersimpan()).toMatchObject({ sumberObat: null, jumlah: null });

    palsu.resep.mockResolvedValue([resep({ status: "Diterima", dispensings: [] })]);
    await expect(catat({ status: "TidakTersedia", waktuPemberian: undefined })).resolves.toMatchObject({ status: "TidakTersedia" });
  });
});

describe("cairan pelarut obat", () => {
  const LAMA = { id: "c-0", kunjunganId: "igd-1", volume: 100, waktu: pukul("09:00") };
  beforeEach(() => palsu.resep.mockResolvedValue([resep()]));

  it("volumenya masuk ke balans cairan pada jam pemberian", async () => {
    await expect(catat({ volume: 100 })).resolves.toMatchObject({ volume: 100 });
    expect(palsu.catatCairan.mock.calls[0][0]).toMatchObject([
      { kategori: "IV", subKategori: "Furosemid", volume: 100, waktu: pukul("08:05"), shift: "Pagi", marEntryId: "m-1", pencatat: "Ns. Rina" },
    ]);
  });

  it("tanpa volume tidak menulis cairan, dan hanya untuk obat lewat vena yang diberikan", async () => {
    await catat();
    expect(palsu.catatCairan).not.toHaveBeenCalled();
    await expect(catat({ status: "Ditunda", waktuPemberian: undefined, volume: 100 })).rejects.toThrow("lewat vena");
    palsu.resep.mockResolvedValue([resep({}, { rute: "Oral" })]);
    await expect(catat({ volume: 100 })).rejects.toThrow("lewat vena");
  });

  it("catatan yang diperbaiki membatalkan cairan lamanya", async () => {
    palsu.listDosis.mockResolvedValue([{ ...CATATAN_DEWI, cairan: [LAMA] }]);
    await catat({ menggantikan: "m-0", volume: 100 });
    expect(palsu.batalkanCairan.mock.calls[0].slice(0, 3)).toMatchObject(["c-0", "igd-1", { deletedOleh: "Ns. Rina" }]);
    expect(palsu.catatCairan.mock.calls[0][0]).toMatchObject([{ volume: 100, waktu: pukul("09:00") }]);

    palsu.catatCairan.mockClear();
    await catat({ menggantikan: "m-0", volumeTerbaca: 100, status: "Ditunda", waktuPemberian: undefined });
    expect(palsu.batalkanCairan).toHaveBeenCalledTimes(2);
    expect(palsu.catatCairan).not.toHaveBeenCalled();
  });

  it("volume yang baru diisi perawat lain tidak hilang oleh perbaikan catatan", async () => {
    palsu.listDosis.mockResolvedValue([{ ...CATATAN_DEWI, cairan: [LAMA] }]);
    await expect(catat({ menggantikan: "m-0", catatan: "Diberikan pelan" })).resolves.toMatchObject({ volume: 100 });
    expect(palsu.catatCairan.mock.calls[0][0]).toMatchObject([{ volume: 100, waktu: pukul("09:00"), marEntryId: "m-1" }]);

    palsu.catatCairan.mockClear();
    await catat({ menggantikan: "m-0", volumeTerbaca: 100 });
    expect(palsu.catatCairan).not.toHaveBeenCalled();
  });

  it("volume yang baru dibatalkan perawat lain tidak muncul lagi", async () => {
    palsu.listDosis.mockResolvedValue([CATATAN_DEWI]);
    await catat({ menggantikan: "m-0", volume: 100, volumeTerbaca: 100 });
    expect(palsu.catatCairan).not.toHaveBeenCalled();
  });
});

describe("petugas kedua obat High Alert", () => {
  beforeEach(() => palsu.resep.mockResolvedValue([resep({}, { isHAM: true })]));

  it("wajib mengonfirmasi, dan buktinya hanya untuk dosis ini", async () => {
    await expect(catat()).rejects.toThrow("wajib mengonfirmasi pemberian obat High Alert");
    expect(palsu.createEntry).not.toHaveBeenCalled();
    await catat({ buktiPetugas: "bukti" });
    expect(palsu.terima.mock.calls[0]).toMatchObject(["bukti", {}, "mar|k-1|i-1|2026-12-26|Pagi|08:00", PERAWAT]);
    expect(tersimpan()).toMatchObject({ perawat: "Ns. Rina", perawat2: "Ns. Dewi", perawat2PegawaiId: "p-2", perawat2Bukti: "b-1" });
  });

  it("tidak diperlukan bila obatnya ditunda", async () => {
    await expect(catat({ status: "Ditunda", waktuPemberian: undefined })).resolves.toMatchObject({ status: "Ditunda" });
  });
});

describe("sisa narkotika", () => {
  const dibuang = { jenis: "Dibuang", jumlah: 0.5, satuan: "ampul", cara: "SaluranAir" } as const;
  beforeEach(() => palsu.resep.mockResolvedValue([resep({}, { kategori: "Narkotika" })]));

  it("pemberian wajib menyebut habis atau ada sisa, sisanya wajib disaksikan", async () => {
    await expect(catat()).rejects.toThrow("habis terpakai atau ada sisa");
    await expect(catat({ sisa: { jenis: "Habis" } })).resolves.toMatchObject({ sisa: { jenis: "Habis" } });
    await expect(catat({ sisa: dibuang })).rejects.toThrow("wajib mengonfirmasi pembuangan sisa obat");
    await catat({ sisa: dibuang, buktiPetugas: "bukti" });
    expect(palsu.createEntry.mock.lastCall?.[0]).toMatchObject({
      sisa: "Dibuang", sisaJumlah: 0.5, sisaSatuan: "ampul", sisaCara: "SaluranAir", perawat2: "Ns. Dewi",
    });
  });

  it("obat yang sudah disiapkan tetapi batal diberikan juga dicatat", async () => {
    const batal = { status: "Ditolak", waktuPemberian: undefined, catatan: "Pasien menolak" } as const;
    await expect(catat({ ...batal, sisa: { ...dibuang, jumlah: 1 }, buktiPetugas: "bukti" })).resolves.toMatchObject({ status: "Ditolak", sisa: { jumlah: 1 } });
    await expect(catat({ ...batal, sisa: { jenis: "Habis" } })).rejects.toThrow("tidak bisa dicatat habis");
  });

  it("obat biasa tidak menyimpan sisa", async () => {
    palsu.resep.mockResolvedValue([resep()]);
    await catat({ sisa: { jenis: "Habis" } });
    expect(tersimpan()).toMatchObject({ sisa: null });
  });
});

describe("obat yang melewati durasinya", () => {
  const dipesan = new Date(pukul("06:00").getTime() - 3 * 86_400_000);
  const antibiotik = () => palsu.acuan.mockResolvedValue(new Map([["OB-1", { satuan: "Vial", kelompok: "Antibiotik" }]]));

  it("antibiotik berhenti sendiri, pemberian sesudahnya wajib disertai kejadiannya", async () => {
    antibiotik();
    palsu.resep.mockResolvedValue([resep({ createdAt: dipesan })]);
    const { items } = await layanan.get("k-1", PERAWAT);
    expect(items[0].akhir).toEqual({ pada: rsJamDinding(pukul("06:00")), sebab: "LewatDurasi" });
    await expect(catat()).rejects.toThrow("berakhir pukul 06:00");
    await expect(catat({ catatan: "Diminta dokter jaga" })).resolves.toMatchObject({ status: "Diberikan" });
  });

  it("berjalan lagi sesudah dilanjutkan dokter, dan obat golongan lain hanya diperingatkan", async () => {
    antibiotik();
    const lanjut = { id: "ins-1", jenis: "Lanjut", sumber: "Langsung", dokter: "dr. Sari", pencatat: "dr. Sari", createdAt: pukul("07:00"), berlakuSampai: pukul("23:00") };
    palsu.resep.mockResolvedValue([resep({ createdAt: dipesan }, { instruksi: [lanjut] })]);
    expect((await layanan.get("k-1", PERAWAT)).items[0]).toMatchObject({ akhir: undefined, batas: { otomatis: true, sampai: rsJamDinding(pukul("23:00")) } });

    palsu.acuan.mockResolvedValue(new Map());
    palsu.resep.mockResolvedValue([resep({ createdAt: dipesan })]);
    expect((await layanan.get("k-1", PERAWAT)).items[0]).toMatchObject({ akhir: undefined, batas: { otomatis: false } });
  });
});

describe("obat yang berakhir", () => {
  const henti = { dihentikanAt: pukul("08:30"), dihentikanOleh: "dr. Sari", alasanHenti: "Alergi", catatanHenti: "ruam" };

  it("pemberian sesudah dihentikan wajib disertai kejadiannya, yang sebelumnya tidak", async () => {
    palsu.resep.mockResolvedValue([resep({}, henti)]);
    await expect(catat({ waktuPemberian: "09:00" })).rejects.toThrow("berakhir pukul 08:30");
    await expect(catat({ waktuPemberian: "09:00", catatan: "Dokter sudah dikabari" })).resolves.toMatchObject({ waktuPemberian: "09:00" });
    await expect(catat({ waktuPemberian: "08:20" })).resolves.toMatchObject({ waktuPemberian: "08:20" });
  });

  it("catatan diberikan yang keliru tetap bisa dibetulkan sesudah obatnya dihentikan", async () => {
    palsu.resep.mockResolvedValue([resep({}, { ...henti, dihentikanAt: pukul("07:50") })]);
    const ditunda = { status: "Ditunda", waktuPemberian: undefined } as const;
    await expect(catat(ditunda)).rejects.toThrow("tidak perlu dicatat");
    palsu.listDosis.mockResolvedValue([CATATAN_DEWI]);
    await expect(catat(ditunda)).rejects.toThrow("sudah dicatat oleh Ns. Dewi");
    await expect(catat({ ...ditunda, menggantikan: "m-0" })).resolves.toMatchObject({ status: "Ditunda" });
  });

  it("MAR menyebut siapa yang menghentikan dan alasannya", async () => {
    palsu.resep.mockResolvedValue([resep({}, henti)]);
    const { items } = await layanan.get("k-1", PERAWAT);
    expect(items[0].akhir).toEqual({ pada: rsJamDinding(pukul("08:30")), sebab: "Dihentikan", oleh: "dr. Sari", alasan: "Alergi, ruam" });
  });

  it("resep yang dikembalikan Farmasi memakai jam dan alasan telaahnya", async () => {
    const telaah = { hasil: "Dikembalikan", createdAt: pukul("08:45"), apoteker: "Apt. Lia", alasanKembali: "Dosis melebihi batas" };
    palsu.resep.mockResolvedValue([resep({ status: "Dikembalikan", dispensings: [], telaahs: [telaah] })]);
    const { items } = await layanan.get("k-1", PERAWAT);
    expect(items[0].akhir).toMatchObject({ sebab: "Dikembalikan", oleh: "Apt. Lia", alasan: "Dosis melebihi batas" });
    expect(items[0].diserahkan).toBeUndefined();

    palsu.resep.mockResolvedValue([resep({ status: "Dibatalkan", dispensings: [], telaahs: [telaah] })]);
    palsu.listEntries.mockResolvedValue([{ ...PAGI, id: "m-0", perawat: "Ns. Rina", perawat2: "", catatan: "", batch: [], cairan: [] }]);
    expect((await layanan.get("k-1", PERAWAT)).items[0].akhir).toEqual(items[0].akhir);
  });

  it("resep yang dibatalkan hanya tampil bila pernah dicatat", async () => {
    palsu.resep.mockResolvedValue([resep({ status: "Dibatalkan", dispensings: [] })]);
    expect((await layanan.get("k-1", PERAWAT)).items).toEqual([]);
    palsu.listEntries.mockResolvedValue([{ ...PAGI, id: "m-0", perawat: "Ns. Rina", perawat2: "", catatan: "", batch: [], cairan: [] }]);
    expect((await layanan.get("k-1", PERAWAT)).items).toHaveLength(1);
  });
});

describe("catatan yang sudah ada", () => {
  it("kiriman ulang dijawab dengan catatan yang sama, catatan lain harus disebut", async () => {
    palsu.resep.mockResolvedValue([resep()]);
    palsu.findKiriman.mockResolvedValue({ ...PAGI, id: "m-1", perawat: "Ns. Rina", authorUserId: "u-1", batch: [], cairan: [] });
    await expect(catat()).resolves.toMatchObject({ id: "m-1" });
    expect(palsu.createEntry).not.toHaveBeenCalled();

    palsu.findKiriman.mockResolvedValue(null);
    palsu.listDosis.mockResolvedValue([CATATAN_DEWI]);
    await expect(catat()).rejects.toThrow("sudah dicatat oleh Ns. Dewi");
    await catat({ menggantikan: "m-0" });
    expect(palsu.createEntry).toHaveBeenCalledOnce();
  });

  it("jam shift yang diubah tidak membuat dosis yang sama dicatat dua kali", async () => {
    const siang = makeMarService({ clock: { now: () => pukul("15:00") } });
    const dosis = { ...PAGI, shift: "Siang", jadwal: "14:00", waktuPemberian: "14:10" } as const;
    palsu.jamShift.mockResolvedValue({ Pagi: { mulai: "07:00" }, Siang: { mulai: "14:00" }, Malam: { mulai: "21:00" } });
    palsu.resep.mockResolvedValue([resep({}, { signa: "5×1" })]);
    palsu.listDosis.mockResolvedValue([{ ...CATATAN_DEWI, tanggal: "2026-12-25", shift: "Malam", jadwal: "14:00" }, { ...CATATAN_DEWI, jadwal: "14:00" }]);
    await expect(siang.addEntry("k-1", dosis, PERAWAT, "m-1")).rejects.toThrow("sudah dicatat oleh Ns. Dewi");
    await siang.addEntry("k-1", { ...dosis, menggantikan: "m-0" }, PERAWAT, "m-1");
    expect(tersimpan()).toMatchObject({ tanggal: "2026-12-26", shift: "Pagi", jadwal: "14:00" });
  });
});
