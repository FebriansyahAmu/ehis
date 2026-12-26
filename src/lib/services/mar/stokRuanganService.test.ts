import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  berstok: vi.fn(), createBatch: vi.fn(), perbarui: vi.fn(), keluarkan: vi.fn(), balikkan: vi.fn(),
}));
vi.mock("@/lib/dal/inventory/batchStokDal", () => ({ listTempatBerstok: palsu.berstok }));
vi.mock("@/lib/dal/mar/marDal", () => ({ createBatch: palsu.createBatch }));
vi.mock("@/lib/dal/resep/troliDal", () => ({ perbaruiTroliTerbuka: palsu.perbarui }));
vi.mock("@/lib/services/inventory/keluarObatService", () => ({ keluarObatService: { keluarkan: palsu.keluarkan } }));
vi.mock("@/lib/services/inventory/masukObatService", () => ({ balikkanKeluar: palsu.balikkan }));

import type { Actor } from "@/lib/auth/actor";
import type { MarEntryEntity } from "@/lib/dal/mar/marDal";
import type { Tx } from "@/lib/db/prisma";
import type { MarEntryInput, MarObatDTO } from "@/lib/schemas/mar/mar";
import { makeStokRuanganService } from "./stokRuanganService";

const TX = {} as Tx;
const OBAT = { id: "i-1", resepId: "r-1", kodeObat: "OB-1" } as MarObatDTO;
const isi = (ubahan: object = {}) => ({
  tempatId: "t-1", nama: "Troli Melati", jenis: "Troli_Emergensi", batchNo: "FNT-1", kedaluwarsa: "2027-05-31", jumlah: 4, ...ubahan,
});
const entri = (ubahan: object = {}) => ({ id: "m-1", tempatId: "t-1", jumlah: 2, sumberObat: "TroliEmergensi", ...ubahan }) as MarEntryEntity;

const layanan = makeStokRuanganService();
const pilih = (input: object, sebelumnya: MarEntryEntity | null = null) =>
  layanan.pilih({ kunjunganId: "k-1", obat: OBAT, input: input as MarEntryInput, sebelumnya }, TX);
const sesuaikan = (kini: MarEntryEntity, sebelumnya: MarEntryEntity | null = null, batch?: MarEntryInput["batch"]) =>
  layanan.sesuaikan({ entri: kini, sebelumnya, obat: OBAT, batch, petugas: "Ns. Rina", actor: { userId: "u-1" } as Actor }, TX);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.keluarkan.mockResolvedValue(new Map());
  palsu.berstok.mockResolvedValue([isi(), isi({ batchNo: "UMUM", kedaluwarsa: null, jumlah: 1 }), isi({ tempatId: "t-2", jenis: "Stok_Ruangan", nama: "Lemari", batchNo: null, jumlah: null })]);
});

describe("troli dan persediaan ruangan pasien", () => {
  it("menyebut isi dan batch yang bisa dicocokkan dengan kemasan", async () => {
    expect(await layanan.daftar("k-1", "OB-1")).toEqual([
      { id: "t-1", nama: "Troli Melati", sumber: "TroliEmergensi", jumlah: 5, batch: [{ batchNo: "FNT-1", kedaluwarsa: "2027-05-31", jumlah: 4 }] },
      { id: "t-2", nama: "Lemari", sumber: "StokRuangan", jumlah: 0, batch: [] },
    ]);
  });

  it("hanya menerima tempat di ruangan pasien yang jenisnya sesuai", async () => {
    await expect(pilih({ sumberObat: "TroliEmergensi" })).resolves.toBeNull();
    await expect(pilih({ tempatId: "t-1", sumberObat: "TroliEmergensi" })).resolves.toMatchObject({ nama: "Troli Melati" });
    await expect(pilih({ tempatId: "t-1", sumberObat: "StokRuangan" })).rejects.toThrow("tidak ada di ruangan pasien");
    await expect(pilih({ tempatId: "t-9", sumberObat: "TroliEmergensi" })).rejects.toThrow("tidak ada di ruangan pasien");
  });
});

describe("membetulkan catatan pasien yang sudah pindah ruangan", () => {
  it("troli yang tercatat tetap diterima, troli lain di luar ruangannya tidak", async () => {
    const dulu = entri({ tempatId: "t-9", tempatNama: "Troli IGD" });
    await expect(pilih({ tempatId: "t-9", sumberObat: "TroliEmergensi" }, dulu)).resolves.toEqual({ id: "t-9", nama: "Troli IGD" });
    await expect(pilih({ tempatId: "t-9", sumberObat: "StokRuangan" }, dulu)).rejects.toThrow("tidak ada di ruangan pasien");
    await expect(pilih({ tempatId: "t-8", sumberObat: "TroliEmergensi" }, dulu)).rejects.toThrow("tidak ada di ruangan pasien");
  });
});

describe("stok troli mengikuti catatan pemberian", () => {
  it("keluar saat dicatat, dan batch yang disebut perawat tersimpan di catatannya", async () => {
    const bagian = [{ batchId: "b-1", batchNo: "FNT-1", kedaluwarsa: "2027-05-31", jumlah: 2 }];
    palsu.keluarkan.mockResolvedValue(new Map([["m-1", bagian]]));
    await sesuaikan(entri(), null, { batchNo: "FNT-1", kedaluwarsa: "2027-05-31" });
    expect(palsu.keluarkan.mock.calls[0]).toMatchObject([
      { id: "t-1" }, [{ kodeObat: "OB-1", jumlah: 2, tertulis: [{ batchNo: "FNT-1", jumlah: 2 }] }], { refType: "MAR", refNo: "m-1", refId: "r-1" }, TX, { sudahTerjadi: true },
    ]);
    expect(palsu.createBatch).toHaveBeenCalledWith("m-1", bagian, TX);
    expect(palsu.perbarui).toHaveBeenCalledWith(["i-1"], TX);
    expect(palsu.balikkan).not.toHaveBeenCalled();
  });

  it("catatan yang dibetulkan mengembalikan isi troli lebih dulu", async () => {
    await sesuaikan(entri({ id: "m-2", tempatId: null, jumlah: null, sumberObat: null }), entri());
    expect(palsu.balikkan.mock.calls[0]).toMatchObject([{ refType: "MAR", refNo: "m-1" }, { refType: "MAR_KOREKSI", refNo: "m-2" }, TX]);
    expect(palsu.keluarkan).not.toHaveBeenCalled();
    expect(palsu.perbarui).toHaveBeenCalledOnce();
  });

  it("obat yang sudah diserahkan Farmasi tidak menyentuh stok ruangan", async () => {
    await sesuaikan(entri({ tempatId: null, jumlah: null, sumberObat: null }));
    expect(palsu.keluarkan).not.toHaveBeenCalled();
    expect(palsu.perbarui).not.toHaveBeenCalled();
  });
});
