import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { Tx } from "@/lib/db/prisma";
import { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";

const pernahTerbit = vi.hoisted(() => vi.fn());
const pastikanDokter = vi.hoisted(() => vi.fn());
const dokterPenanggung = vi.hoisted(() => vi.fn());
vi.mock("@/lib/dal/spri/spriDal", () => ({ pernahTerbit }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({ dokterPenanggung, pastikanDokter }));

import { dataDisposisi } from "./dataDisposisi";

const DOKTER = "7f1f2c38-6f0e-4b43-9a57-0a3e3f6f1d11";
const LAIN = "7f1f2c38-6f0e-4b43-9a57-0a3e3f6f1d12";
const tx = {} as Tx;
const PERAWAT = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const susun = (isi: DisposisiInput) => dataDisposisi({ id: "k1", dpjpId: "d1" }, isi, PERAWAT, tx);
const kematian = {
  sebabLangsung: "Gagal napas", jenis: "Wajar" as const, pemeriksaId: DOKTER, penerima: { nama: "Budi", hubungan: "Anak" },
};

beforeEach(() => {
  pernahTerbit.mockResolvedValue(false);
  dokterPenanggung.mockResolvedValue({ pegawaiId: LAIN, nama: "dr. Budi" });
  pastikanDokter.mockImplementation(async (pegawaiId: string) => {
    if (pegawaiId !== DOKTER) throw new Error("tidak terdaftar");
    return { pegawaiId, nama: "dr. Sari" };
  });
});

describe("data disposisi", () => {
  it("nama dokter diambil dari data pegawai", async () => {
    const isi = DisposisiInput.parse({ jenis: "Pulang", kondisiUmum: "Baik", dokterId: DOKTER });
    await expect(susun(isi)).resolves.toEqual({ dokter: { pegawaiId: DOKTER, nama: "dr. Sari" }, kematian: undefined });
  });

  it("tanpa pilihan dokter memakai DPJP kunjungan, bukan petugas yang menyelesaikan", async () => {
    await expect(susun(DisposisiInput.parse({ jenis: "Pulang", kondisiUmum: "Baik" }))).resolves.toMatchObject({ dokter: { nama: "dr. Budi" } });
    expect(dokterPenanggung).toHaveBeenCalledWith("d1", PERAWAT);
  });

  it("menyimpan data kematian dengan nama pemeriksa dari server", async () => {
    const isi = DisposisiInput.parse({ jenis: "Meninggal", kondisiUmum: "Meninggal", kematian });
    const { kematian: data } = await susun(isi);
    expect(data).toEqual({
      sebabLangsung: "Gagal napas", jenis: "Wajar", penerima: { nama: "Budi", hubungan: "Anak" }, pemeriksa: { pegawaiId: DOKTER, nama: "dr. Sari" },
    });
  });

  it("menolak pemeriksa yang bukan dokter terdaftar", async () => {
    const isi = DisposisiInput.parse({ jenis: "Meninggal", kondisiUmum: "Meninggal", kematian: { ...kematian, pemeriksaId: LAIN } });
    await expect(susun(isi)).rejects.toThrow("tidak terdaftar");
  });

  it("meninggal tanpa data kematian ditolak", () => {
    expect(DisposisiInput.safeParse({ jenis: "Meninggal", kondisiUmum: "Meninggal" }).success).toBe(false);
  });

  it("rawat inap memerlukan surat perintah, dari isian atau yang sudah terbit", async () => {
    const isi = DisposisiInput.parse({ jenis: "Rawat_Inap", kondisiUmum: "Sedang" });
    await expect(susun(isi)).rejects.toThrow("belum diterbitkan");
    pernahTerbit.mockResolvedValue(true);
    await expect(susun(isi)).resolves.toMatchObject({ kematian: undefined });
  });
});
