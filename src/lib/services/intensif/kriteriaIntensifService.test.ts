import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

vi.mock("@/lib/dal/intensif/kriteriaIntensifDal", () => ({}));
vi.mock("@/lib/dal/pegawaiDal", () => ({}));
vi.mock("@/lib/db/prisma", () => ({ transaction: vi.fn() }));

import { ACUAN_KRITERIA } from "@/lib/intensif/kriteria/acuan";
import { makeKriteriaIntensifService } from "./kriteriaIntensifService";

const KINI = new Date("2026-12-31T04:00:00.000Z");
const ADMIN = { userId: "u1" } as Actor;
const satu = { id: "a", kelompok: "Napas", teks: "Kriteria", batas: null, sumber: "" } as const;

const dal = {
  daftar: vi.fn(), daftarLama: vi.fn(), jumlahRuangan: vi.fn(), cari: vi.fn(), cariStatus: vi.fn(), buat: vi.fn(),
  ubahDraf: vi.fn(), hapusDraf: vi.fn(), gantikan: vi.fn(), versiTerakhir: vi.fn(), berlakukan: vi.fn(),
};
const layanan = makeKriteriaIntensifService({ dal: dal as never, dalamTransaksi: ((aksi: (tx: never) => unknown) => aksi({} as never)) as never, namaPetugas: async () => "Ns. Rina" });

const draf = (isi: object = {}) => ({
  id: "k1", jenisRuangan: "ICU", versi: null, status: "Draf", masuk: [satu], keluar: [satu], nomorSk: null, tanggalSk: null, penyusun: null,
  berlakuAt: null, berlakuOleh: null, digantikanAt: null, diubahOleh: "Ns. Rina", updatedAt: KINI, version: 2, ...isi,
});
const SAH = { nomorSk: "12/DIR/2026", tanggalSk: "2026-12-30", penyusun: "Tim ICU", expectedVersion: 2 };
const berlaku = draf({ id: "k0", status: "Berlaku", versi: 3, nomorSk: "9/DIR/2025", tanggalSk: KINI, penyusun: "Tim ICU", berlakuAt: KINI, berlakuOleh: "Admin" });

beforeEach(() => {
  Object.values(dal).forEach((f) => f.mockReset());
  dal.buat.mockImplementation(async (jenisRuangan: string, isi: object) => draf({ jenisRuangan, ...isi }));
  dal.cari.mockResolvedValue(draf());
  dal.ubahDraf.mockResolvedValue(true);
  dal.berlakukan.mockResolvedValue(true);
  dal.versiTerakhir.mockResolvedValue(3);
});

describe("kriteria intensif", () => {
  it("menampilkan semua jenis ruangan walaupun belum punya kriteria", async () => {
    dal.daftar.mockResolvedValue([draf(), berlaku]);
    dal.daftarLama.mockResolvedValue([]);
    dal.jumlahRuangan.mockResolvedValue([{ locationType: "ICU", _count: { _all: 2 } }]);
    const [icu, hcu, ...lain] = await layanan.daftar();
    expect(icu).toMatchObject({ jenis: "ICU", jumlahRuangan: 2, draf: { id: "k1", pengesahan: null }, berlaku: { id: "k0", pengesahan: { versi: 3 } } });
    expect(hcu).toMatchObject({ jenis: "HCU", jumlahRuangan: 0, draf: null, berlaku: null });
    expect(lain).toHaveLength(4);
  });

  it("memulai draf dari acuan, versi yang berlaku, atau kosong", async () => {
    dal.cariStatus.mockResolvedValue(berlaku);
    expect((await layanan.buatDraf({ jenis: "ICU", dari: "acuan" }, ADMIN)).masuk).toEqual(ACUAN_KRITERIA.ICU?.masuk);
    expect((await layanan.buatDraf({ jenis: "ICU", dari: "berlaku" }, ADMIN)).masuk).toEqual([satu]);
    expect((await layanan.buatDraf({ jenis: "Intensif_Lain", dari: "kosong" }, ADMIN)).masuk).toEqual([]);
    await expect(layanan.buatDraf({ jenis: "Intensif_Lain", dari: "acuan" }, ADMIN)).rejects.toThrow("Belum ada acuan");
  });

  it("memberi tahu bila drafnya sudah dibuat petugas lain", async () => {
    dal.buat.mockRejectedValue({ code: "P2002" });
    await expect(layanan.buatDraf({ jenis: "ICU", dari: "kosong" }, ADMIN)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("menolak mengubah kriteria yang berlaku dan draf yang sudah diubah petugas lain", async () => {
    const isi = { masuk: [satu], keluar: [], expectedVersion: 2 };
    dal.cari.mockResolvedValueOnce(berlaku);
    await expect(layanan.simpanDraf("k0", isi, ADMIN)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    await expect(layanan.simpanDraf("k1", { ...isi, expectedVersion: 1 }, ADMIN)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
    dal.ubahDraf.mockResolvedValue(false);
    await expect(layanan.simpanDraf("k1", isi, ADMIN)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
  });

  it("memberlakukan draf sebagai versi berikutnya dan menggantikan yang lama", async () => {
    await layanan.berlakukan("k1", SAH, ADMIN, KINI);
    expect(dal.gantikan).toHaveBeenCalledWith("ICU", KINI, {});
    expect(dal.berlakukan).toHaveBeenCalledWith("k1", 2, expect.objectContaining({ versi: 4, nomorSk: SAH.nomorSk, berlakuOleh: "Ns. Rina" }), {});
  });

  it("tidak memberlakukan kriteria yang kosong atau SK yang tanggalnya belum tiba", async () => {
    await expect(layanan.berlakukan("k1", { ...SAH, tanggalSk: "2027-01-02" }, ADMIN, KINI)).rejects.toMatchObject({ details: { fields: { tanggalSk: expect.any(String) } } });
    dal.cari.mockResolvedValue(draf({ keluar: [] }));
    await expect(layanan.berlakukan("k1", SAH, ADMIN, KINI)).rejects.toThrow("Kriteria keluar masih kosong");
    expect(dal.gantikan).not.toHaveBeenCalled();
  });
});
