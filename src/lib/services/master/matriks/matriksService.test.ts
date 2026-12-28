import { beforeEach, describe, expect, it, vi } from "vitest";

const TX = { nama: "tx" };
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn(TX) }));
vi.mock("@/lib/dal/master/matriks/matriksDal", () => ({}));

import { JENIS_FARMASI, JENIS_LAYANAN } from "@/lib/master/matriks/jenis";
import { MAKS_SEL, PerubahanFarmasiInput, PerubahanLayananInput } from "@/lib/schemas/master/matriks/matriks";
import { makeMatriksService } from "./matriksService";
import type { MatriksDal } from "./sumberBaris";

const dal = {
  listUnit: vi.fn(),
  listRuangan: vi.fn(),
  listTindakan: vi.fn(),
  listLab: vi.fn(),
  listRadiologi: vi.fn(),
  listObat: vi.fn(),
  listBmhp: vi.fn(),
  listTipeRuangan: vi.fn(),
  hitungBaris: vi.fn(),
  tambahTautan: vi.fn(),
  hapusTautan: vi.fn(),
};
const palsu = dal as unknown as MatriksDal;
const layanan = makeMatriksService({ jenis: JENIS_LAYANAN, dal: palsu });
const farmasi = makeMatriksService({ jenis: JENIS_FARMASI, dal: palsu });

const ruang = (id: string, locationType: string) => ({ id, kode: id, nama: `Ruang ${id}`, locationType, organizationId: "u" });
const RUANGAN = [ruang("igd", "IGD"), ruang("lab", "Laboratorium"), ruang("depo", "Farmasi"), ruang("gudang", "Gudang_Farmasi"), ruang("troli", "Troli_Emergensi")];

const MORFIN = {
  id: "o", kode: "OBT-1", namaGenerik: "Morfin", namaDagang: "MST", kategori: "Analgesik", bentuk: "Tablet", kekuatan: "10 mg",
  golongan: "Narkotika_II", isHAM: true, isLASA: false, isColdChain: false, isFormularium: true, formularium: [{ locationId: "depo" }],
};
const KASA = {
  id: "b", kode: "BHP-1", nama: "Kasa", merek: null, kategori: "Kasa & Pembalut", ukuran: "16x16 cm", satuan: "Lembar", isSteril: true, isImplan: false, formularium: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  dal.listUnit.mockResolvedValue([{ id: "u", nama: "Unit", parentId: null, isRoot: false }]);
  dal.listRuangan.mockResolvedValue(RUANGAN);
  for (const daftar of [dal.listTindakan, dal.listLab, dal.listRadiologi, dal.listObat, dal.listBmhp]) daftar.mockResolvedValue([]);
  dal.listTipeRuangan.mockImplementation(async (ids: string[]) => RUANGAN.filter((r) => ids.includes(r.id)));
  dal.hitungBaris.mockImplementation(async (_jenis: string, ids: string[]) => ids.length);
  dal.tambahTautan.mockImplementation(async (_jenis: string, tautan: unknown[]) => tautan);
  dal.hapusTautan.mockImplementation(async (_jenis: string, tautan: unknown[]) => tautan);
});

describe("matriks layanan", () => {
  it("menyatukan tiga katalog dan membuang tautan ke ruangan nonaktif", async () => {
    dal.listTindakan.mockResolvedValue([
      { id: "t", kode: "1", nama: "Infus", kategori: "Tindakan_Medis", kompleksitas: "Sedang", layanan: [{ locationId: "igd" }, { locationId: "tutup" }] },
    ]);
    dal.listLab.mockResolvedValue([{ id: "l", kode: "2", nama: "Hb", kategori: "Hematologi", layananUnits: [{ locationId: "lab" }] }]);
    const { baris } = await layanan.muat();
    expect(baris).toEqual([
      { id: "t", jenis: "tindakan", kode: "1", nama: "Infus", kategori: "Tindakan_Medis", keterangan: "Sedang", tanda: [], ruanganIds: ["igd"] },
      { id: "l", jenis: "lab", kode: "2", nama: "Hb", kategori: "Laboratorium", keterangan: "Hematologi", tanda: [], ruanganIds: ["lab"] },
    ]);
    expect(dal.listObat).not.toHaveBeenCalled();
  });

  it("menyembunyikan depo, kecuali terlanjur ditautkan", async () => {
    await expect(layanan.muat()).resolves.toMatchObject({ ruangan: [{ id: "igd" }, { id: "lab" }] });
    dal.listRadiologi.mockResolvedValue([{ id: "r", kode: "3", nama: "Foto", modalitas: "XR", layananUnits: [{ locationId: "depo" }] }]);
    const { ruangan } = await layanan.muat();
    expect(ruangan.map((r) => r.id)).toEqual(["depo", "igd", "lab"]);
  });
});

describe("ketersediaan farmasi", () => {
  it("memuat obat dan BMHP dengan penandanya, hanya di depo dan gudang farmasi", async () => {
    dal.listObat.mockResolvedValue([MORFIN]);
    dal.listBmhp.mockResolvedValue([KASA]);
    const { baris, ruangan } = await farmasi.muat();
    expect(baris).toEqual([
      { id: "o", jenis: "obat", kode: "OBT-1", nama: "Morfin", kategori: "Analgesik", keterangan: "Tablet 10 mg · MST", tanda: ["ham", "narkotika"], ruanganIds: ["depo"] },
      { id: "b", jenis: "bmhp", kode: "BHP-1", nama: "Kasa", kategori: "Kasa & Pembalut", keterangan: "16x16 cm · Lembar", tanda: ["steril"], ruanganIds: [] },
    ]);
    expect(ruangan.map((r) => r.id)).toEqual(["depo", "gudang"]);
    expect(dal.listTindakan).not.toHaveBeenCalled();
  });

  it("menolak obat dan BMHP di luar lokasi farmasi", async () => {
    await expect(farmasi.ubah({ boleh: true, baris: [{ jenis: "obat", id: "o", ruanganIds: ["troli"] }] })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(farmasi.ubah({ boleh: true, baris: [{ jenis: "bmhp", id: "b", ruanganIds: ["igd"] }] })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(dal.tambahTautan).not.toHaveBeenCalled();
  });
});

describe("ubah tautan", () => {
  it("menulis per jenis di satu transaksi", async () => {
    const hasil = await layanan.ubah({
      boleh: true,
      baris: [
        { jenis: "lab", id: "l1", ruanganIds: ["lab"] },
        { jenis: "tindakan", id: "t1", ruanganIds: ["igd", "lab"] },
        { jenis: "lab", id: "l2", ruanganIds: ["lab"] },
      ],
    });
    expect(hasil.baris).toEqual([
      { jenis: "tindakan", id: "t1", ruanganIds: ["igd", "lab"] },
      { jenis: "lab", id: "l1", ruanganIds: ["lab"] },
      { jenis: "lab", id: "l2", ruanganIds: ["lab"] },
    ]);
    expect(dal.tambahTautan.mock.calls).toEqual([
      ["tindakan", [{ barisId: "t1", ruanganId: "igd" }, { barisId: "t1", ruanganId: "lab" }], TX],
      ["lab", [{ barisId: "l1", ruanganId: "lab" }, { barisId: "l2", ruanganId: "lab" }], TX],
    ]);
    expect(dal.hapusTautan).not.toHaveBeenCalled();
  });

  it("hanya melaporkan tautan yang benar-benar berubah", async () => {
    dal.tambahTautan.mockResolvedValue([{ barisId: "t1", ruanganId: "lab" }]);
    const hasil = await layanan.ubah({ boleh: true, baris: [{ jenis: "tindakan", id: "t1", ruanganIds: ["igd", "lab"] }] });
    expect(hasil.baris).toEqual([{ jenis: "tindakan", id: "t1", ruanganIds: ["lab"] }]);
  });

  it("menolak lab di luar laboratorium dan ruangan penyimpanan", async () => {
    await expect(layanan.ubah({ boleh: true, baris: [{ jenis: "lab", id: "l", ruanganIds: ["igd"] }] })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(layanan.ubah({ boleh: true, baris: [{ jenis: "tindakan", id: "t", ruanganIds: ["depo"] }] })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(dal.tambahTautan).not.toHaveBeenCalled();
  });

  it("menolak baris atau ruangan yang tidak ada atau nonaktif", async () => {
    await expect(layanan.ubah({ boleh: true, baris: [{ jenis: "tindakan", id: "t", ruanganIds: ["tutup"] }] })).rejects.toMatchObject({ code: "NOT_FOUND" });
    dal.hitungBaris.mockResolvedValue(0);
    await expect(farmasi.ubah({ boleh: true, baris: [{ jenis: "obat", id: "o", ruanganIds: ["depo"] }] })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dal.tambahTautan).not.toHaveBeenCalled();
  });

  it("melepas tautan tanpa syarat, supaya tautan yang keliru selalu bisa dibuang", async () => {
    await expect(layanan.ubah({ boleh: false, baris: [{ jenis: "lab", id: "l", ruanganIds: ["igd", "tutup"] }] })).resolves.toEqual({ baris: [{ jenis: "lab", id: "l", ruanganIds: ["igd", "tutup"] }] });
    expect(dal.listTipeRuangan).not.toHaveBeenCalled();
    expect(dal.hapusTautan).toHaveBeenCalledWith("lab", [{ barisId: "l", ruanganId: "igd" }, { barisId: "l", ruanganId: "tutup" }], TX);
  });
});

describe("batas permintaan", () => {
  const ID = "0193a5b0-0000-7000-8000-000000000001";
  const isi = (jenis: string, jumlah: number, ruanganIds = [ID]) => ({ boleh: true, baris: Array.from({ length: jumlah }, () => ({ jenis, id: ID, ruanganIds })) });

  it("membatasi jumlah tautan, bukan hanya jumlah baris", () => {
    expect(PerubahanLayananInput.safeParse(isi("lab", 1)).success).toBe(true);
    expect(PerubahanLayananInput.safeParse(isi("lab", 0)).success).toBe(false);
    expect(PerubahanLayananInput.safeParse(isi("lab", MAKS_SEL / 2 + 1, [ID, ID])).success).toBe(false);
  });

  it("tiap alamat hanya menerima jenis miliknya", () => {
    expect(PerubahanFarmasiInput.safeParse(isi("obat", 1)).success).toBe(true);
    expect(PerubahanFarmasiInput.safeParse(isi("bmhp", 1)).success).toBe(true);
    expect(PerubahanFarmasiInput.safeParse(isi("tindakan", 1)).success).toBe(false);
    expect(PerubahanLayananInput.safeParse(isi("obat", 1)).success).toBe(false);
  });
});
