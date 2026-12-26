import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  listTerbuka: vi.fn(),
  listPenggantian: vi.fn(),
  createPenggantian: vi.fn(),
  findPenggantian: vi.fn(),
  kunci: vi.fn(),
  kunciKunjungan: vi.fn(),
  keluarkan: vi.fn(),
  masukkan: vi.fn(),
  batchDiserahkan: vi.fn(),
  terima: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/resep/troliDal", () => palsu);
vi.mock("@/lib/dal/resep/resepDal", () => ({ kunci: palsu.kunci }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ kunci: palsu.kunciKunjungan }));
vi.mock("@/lib/dal/pengembalian/pengembalianDal", () => ({ listBatchDiserahkan: palsu.batchDiserahkan, jumlahMasukStok: async () => new Map() }));
vi.mock("@/lib/dal/inventory/stockDal", () => ({ findLocationNames: async () => [{ id: "ruang-1", nama: "Bangsal Melati" }] }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Apt. Lia" }));
vi.mock("@/lib/services/inventory/masukObatService", () => ({ masukkanObat: palsu.masukkan, bagiKembali: (asal: object[]) => asal }));
vi.mock("@/lib/services/inventory/keluarObatService", () => ({
  idTempat: async () => "depo-1",
  keluarObatService: { keluarkan: palsu.keluarkan, stokDepo: async () => new Map([["obat-1", { jumlah: 8, batch: [{ id: "sb-1", batchNo: "ADR-1", kedaluwarsa: "2027-05-31", jumlah: 8 }] }]]) },
}));
vi.mock("@/lib/services/obat/acuanObatService", () => ({ acuanObatService: { peta: async () => new Map([["OB-1", { id: "obat-1", satuan: "Ampul" }]]) } }));
vi.mock("@/lib/services/petugasKedua/petugasKeduaService", () => ({
  listPetugasKedua: vi.fn(),
  PENDAMPING_NARKOTIKA: {},
  petugasKeduaService: { konfirmasi: vi.fn(), terima: palsu.terima },
  petugasKeduaWajib: (_syarat: object, keperluan: string) => new Error(`wajib mengonfirmasi ${keperluan}`),
}));

import type { Actor } from "@/lib/auth/actor";
import type { PenarikanInput, PenggantianInput } from "@/lib/schemas/resep/penggantian";
import { makeIsiTroliService } from "./isiTroliService";
import { makePenggantianTroliService } from "./penggantianTroliService";

const APOTEKER = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const troli = (ubahan: object = {}) => ({
  resepItemId: "i-1", resepId: "r-1", kunjunganId: "k-1", statusResep: "Menunggu", kodeObat: "OB-1", namaObat: "Epinefrin", kategori: "Reguler",
  depoKode: "DEPO", depoNama: "Depo RI", noRM: "26010001", namaPasien: "Joko", ruanganId: "ruang-1", hentiSebelumSerah: false,
  tempatId: null, tempatNama: null, jumlah: 10, dipakai: 3, diganti: 1, dariPasien: 0, terganti: 1, kembali: 0, ...ubahan,
});
const clock = { now: () => new Date("2026-12-26T02:00:00Z") };
const layanan = makePenggantianTroliService({ clock });
const ganti = (ubahan: Partial<PenggantianInput> = {}) => layanan.ganti("i-1", { tempatId: null, jumlah: 2, batch: [], ...ubahan }, APOTEKER, "g-1");
const tarik = (ubahan: Partial<PenarikanInput> = {}) => layanan.tarik("i-1", { tempatId: null, jumlah: 2, batch: [], ...ubahan }, APOTEKER, "g-1");
const tersimpan = () => palsu.createPenggantian.mock.calls[0]?.[0];
const terbuka = (...daftar: object[]) => palsu.listTerbuka.mockResolvedValue(daftar);

beforeEach(() => {
  vi.resetAllMocks();
  terbuka(troli());
  palsu.listPenggantian.mockResolvedValue([]);
  palsu.batchDiserahkan.mockResolvedValue([]);
  palsu.keluarkan.mockResolvedValue(new Map([["i-1", [{ batchId: "sb-1", batchNo: "ADR-1", kedaluwarsa: "2027-05-31", jumlah: 2 }]]]));
});

describe("obat troli yang perlu diganti", () => {
  it("menyebut ruangan, sisa yang belum diganti, dan batch yang disarankan", async () => {
    await expect(makeIsiTroliService({ clock }).daftar(APOTEKER)).resolves.toMatchObject({
      perluDiganti: [{
        ruangan: "Bangsal Melati", satuan: "ampul", jumlah: 2, stok: 8, dariObatPasien: false, saranBatch: [{ batchNo: "ADR-1", jumlah: 2 }],
      }],
      berlebih: [],
    });
  });

  it("keluar dari stok depo bila obat pasiennya belum diserahkan", async () => {
    await ganti();
    expect(palsu.keluarkan.mock.calls[0]).toEqual([
      { kode: "DEPO" }, [{ id: "i-1", kodeObat: "OB-1", jumlah: 2, tertulis: undefined }],
      { refType: "PENGGANTIAN_OBAT", refId: "r-1", petugas: "Apt. Lia", actorId: "u-1" }, {}, { tujuanId: undefined },
    ]);
    expect(palsu.kunciKunjungan).toHaveBeenCalledWith("k-1", {});
    expect(tersimpan()).toMatchObject([{ id: "g-1", resepItemId: "i-1", jumlah: 2, lewat: "Depo", batchNo: "ADR-1" }]);
  });

  it("dipindahkan ke stok troli bila trolinya terdaftar", async () => {
    terbuka(troli({ tempatId: "t-1", tempatNama: "Troli Melati" }), troli({ tempatId: "t-2" }));
    await ganti({ tempatId: "t-1" });
    expect(palsu.keluarkan.mock.calls[0][4]).toEqual({ tujuanId: "t-1" });
    expect(tersimpan()).toMatchObject([{ tempatId: "t-1", lewat: "Depo" }]);
    await expect(ganti({ tempatId: "t-9" })).rejects.toThrow("sudah dibereskan");
  });

  it("dicatat penuh walau stok di Inventory kurang", async () => {
    palsu.keluarkan.mockResolvedValue(new Map([["i-1", [{ batchId: "sb-1", batchNo: "ADR-1", kedaluwarsa: null, jumlah: 1 }]]]));
    await ganti();
    expect(tersimpan().map((b: { jumlah: number }) => b.jumlah)).toEqual([1, 1]);
    expect(tersimpan().map((b: { id?: string }) => b.id)).toEqual(["g-1", undefined]);
  });

  it("bila obatnya sudah diserahkan, troli diisi dari obat pasien tanpa mengurangi stok lagi", async () => {
    terbuka(troli({ statusResep: "Selesai" }));
    await ganti();
    expect(palsu.keluarkan).not.toHaveBeenCalled();
    expect(palsu.masukkan).not.toHaveBeenCalled();
    expect(tersimpan()).toMatchObject([{ jumlah: 2, lewat: "Resep" }]);
  });

  it("batch yang diterima pasien ikut masuk ke troli terdaftar", async () => {
    terbuka(troli({ statusResep: "Selesai", tempatId: "t-1" }));
    palsu.batchDiserahkan.mockResolvedValue([{ resepItemId: "i-1", batchNo: "ADR-1", kedaluwarsa: null, jumlah: 9 }]);
    palsu.listPenggantian.mockResolvedValue([{ resepItemId: "i-1", tempatId: "t-1", lewat: "Resep", jumlah: 1, batchNo: null, kedaluwarsa: null }]);
    await ganti({ tempatId: "t-1" });
    expect(palsu.masukkan.mock.calls[0][0]).toMatchObject({ tempat: { id: "t-1" }, jumlah: 2, asal: [{ batchNo: "ADR-1" }], sudahMasuk: 1 });
  });

  it.each([
    ["obatnya dihentikan sebelum diserahkan", { hentiSebelumSerah: true }],
    ["yang dipakai melebihi resepnya", { jumlah: 1 }],
  ])("tetap keluar dari depo bila %s", async (_keadaan, ubahan) => {
    terbuka(troli({ statusResep: "Selesai", ...ubahan }));
    await ganti();
    expect(palsu.keluarkan).toHaveBeenCalledOnce();
    expect(tersimpan()).toMatchObject([{ jumlah: 2, lewat: "Depo" }]);
  });

  it("tidak bisa melebihi yang dipakai, dan yang sudah diganti petugas lain ditolak", async () => {
    await expect(ganti({ jumlah: 3 })).rejects.toThrow("tinggal 2");
    terbuka();
    await expect(ganti()).rejects.toThrow("sudah dibereskan");
    expect(palsu.createPenggantian).not.toHaveBeenCalled();
  });

  it("kiriman ulang tidak mengurangi stok dua kali", async () => {
    palsu.findPenggantian.mockResolvedValue({ id: "g-1", authorUserId: "u-1" });
    await ganti();
    expect(palsu.keluarkan).not.toHaveBeenCalled();
  });
});

describe("narkotika dari troli", () => {
  const batch = [{ batchNo: "MRF-77", kedaluwarsa: "2027-05-31", jumlah: 2 }];
  beforeEach(() => terbuka(troli({ kategori: "Narkotika" })));

  it("wajib pendamping dan batch, keduanya tersimpan", async () => {
    await expect(ganti({ batch })).rejects.toThrow("wajib mengonfirmasi penggantian narkotika");
    palsu.terima.mockResolvedValue({ pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" });
    await expect(ganti({ buktiPendamping: "bukti" })).rejects.toThrow("harus 2, sekarang 0");
    await ganti({ batch, buktiPendamping: "bukti" });
    expect(tersimpan()).toMatchObject([{ pendamping: "Ns. Dewi", pendampingProfesi: "Perawat", pendampingBukti: "b-1" }]);
  });

  it("satu konfirmasi disimpan sekali walau batch-nya lebih dari satu", async () => {
    palsu.terima.mockResolvedValue({ pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" });
    const bagian = (batchNo: string) => ({ batchId: null, batchNo, kedaluwarsa: "2027-05-31", jumlah: 1 });
    palsu.keluarkan.mockResolvedValue(new Map([["i-1", [bagian("A"), bagian("B")]]]));
    await ganti({ batch: [bagian("A"), bagian("B")], buktiPendamping: "bukti" });
    expect(tersimpan().map((b: { pendampingBukti?: string }) => b.pendampingBukti)).toEqual(["b-1", undefined]);
    expect(tersimpan().map((b: { pendamping?: string }) => b.pendamping)).toEqual(["Ns. Dewi", "Ns. Dewi"]);
  });
});

describe("isi troli yang berlebih", () => {
  const lebih = (ubahan: object = {}) => troli({ dipakai: 0, diganti: 2, terganti: 2, ...ubahan });
  const lain = (ubahan: object = {}) =>
    troli({ resepItemId: "i-2", resepId: "r-2", kunjunganId: "k-2", noRM: "26010002", namaPasien: "Siti", dipakai: 1, diganti: 0, terganti: 0, ...ubahan });

  it("terlihat bersama pasien lain yang memakai obat yang sama dari troli itu", async () => {
    terbuka(lebih(), lain(), lain({ resepItemId: "i-3", ruanganId: "ruang-2" }), lain({ resepItemId: "i-4", kodeObat: "OB-9" }));
    const { berlebih } = await makeIsiTroliService({ clock }).daftar(APOTEKER);
    expect(berlebih).toMatchObject([{ resepItemId: "i-1", jumlah: 2, kePasien: false, pemakaiLain: [{ resepItemId: "i-2", namaPasien: "Siti", jumlah: 1 }] }]);
  });

  it("kembali ke depo dengan batch yang tadi diisikan", async () => {
    terbuka(lebih());
    palsu.listPenggantian.mockResolvedValue([{ resepItemId: "i-1", tempatId: null, lewat: "Depo", jumlah: 2, batchNo: "ADR-1", kedaluwarsa: null }]);
    await tarik();
    expect(palsu.masukkan.mock.calls[0]).toMatchObject([
      { tempat: { kode: "DEPO" }, kodeObat: "OB-1", jumlah: 2, asal: [{ batchNo: "ADR-1", jumlah: 2 }], sudahMasuk: 0 }, { refType: "PENARIKAN_TROLI" }, {},
    ]);
    expect(tersimpan()).toMatchObject([{ jumlah: 2, lewat: "Ditarik" }]);
    await expect(tarik({ jumlah: 3 })).rejects.toThrow("berlebih tinggal 2");
  });

  it("dari troli terdaftar dipindahkan ke depo", async () => {
    terbuka(lebih({ tempatId: "t-1" }));
    await tarik({ tempatId: "t-1" });
    expect(palsu.keluarkan.mock.calls[0]).toMatchObject([{ id: "t-1" }, [{ jumlah: 2 }], {}, {}, { tujuanId: "depo-1", sudahTerjadi: true }]);
    expect(palsu.masukkan).not.toHaveBeenCalled();
  });

  it("obat pasien yang terlanjur dimasukkan ke troli kembali ke pasien, bukan ke depo", async () => {
    terbuka(lebih({ tempatId: "t-1", dariPasien: 2, statusResep: "Selesai" }));
    await tarik({ tempatId: "t-1" });
    expect(palsu.keluarkan.mock.calls[0]).toMatchObject([{ id: "t-1" }, [{ jumlah: 2 }], {}, {}, { sudahTerjadi: true }]);
    expect(tersimpan()).toMatchObject([{ lewat: "KePasien" }]);
  });

  it("dialihkan ke pasien yang sebenarnya memakai, tanpa menggerakkan stok", async () => {
    terbuka(lebih(), lain());
    palsu.listTerbuka.mockImplementation(async (ids?: string[]) => [lebih(), lain()].filter((t) => !ids || ids.includes(t.resepItemId)));
    await tarik({ jumlah: 1, untukItemId: "i-2" });
    expect(tersimpan()).toMatchObject([{ id: "g-1", resepItemId: "i-1", lewat: "Dialihkan", jumlah: 1 }, { resepItemId: "i-2", kunjunganId: "k-2", lewat: "Alihan", jumlah: 1 }]);
    expect(palsu.kunciKunjungan.mock.calls.map(([id]) => id)).toEqual(["k-1", "k-2"]);
    expect(palsu.keluarkan).not.toHaveBeenCalled();
    expect(palsu.masukkan).not.toHaveBeenCalled();
    await expect(tarik({ jumlah: 2, untukItemId: "i-2" })).rejects.toThrow("sudah berubah");
  });

  it("obat milik pasien itu sendiri kembali ke pasiennya, tidak bisa dialihkan", async () => {
    const milik = lebih({ dariPasien: 2 });
    palsu.listTerbuka.mockImplementation(async (ids?: string[]) => [milik, lain()].filter((t) => !ids || ids.includes(t.resepItemId)));
    const { berlebih } = await makeIsiTroliService({ clock }).daftar(APOTEKER);
    expect(berlebih).toMatchObject([{ resepItemId: "i-1", kePasien: true, pemakaiLain: [] }]);
    await expect(tarik({ jumlah: 1, untukItemId: "i-2" })).rejects.toThrow("sudah berubah");
    expect(palsu.createPenggantian).not.toHaveBeenCalled();
  });

  it("narkotika yang sudah kedaluwarsa tetap bisa ditarik dari troli", async () => {
    terbuka(lebih({ kategori: "Narkotika" }));
    palsu.terima.mockResolvedValue({ pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" });
    await tarik({ buktiPendamping: "bukti", batch: [{ batchNo: "MRF-70", kedaluwarsa: "2020-01-31", jumlah: 2 }] });
    expect(palsu.masukkan.mock.calls[0][0]).toMatchObject({ asal: [{ batchNo: "MRF-70" }] });
  });

  it("narkotika yang ditarik wajib disaksikan dan disebut batchnya", async () => {
    terbuka(lebih({ kategori: "Narkotika" }));
    await expect(tarik()).rejects.toThrow("wajib mengonfirmasi penarikan narkotika");
    palsu.terima.mockResolvedValue({ pegawaiId: "p-2", nama: "Ns. Dewi", profesi: "Perawat", bukti: "b-1" });
    await expect(tarik({ buktiPendamping: "bukti" })).rejects.toThrow("harus 2, sekarang 0");
    await tarik({ buktiPendamping: "bukti", batch: [{ batchNo: "MRF-77", kedaluwarsa: "2027-05-31", jumlah: 2 }] });
    expect(palsu.masukkan.mock.calls[0][0]).toMatchObject({ asal: [{ batchNo: "MRF-77" }] });
    expect(tersimpan()).toMatchObject([{ pendampingBukti: "b-1" }]);
  });
});
