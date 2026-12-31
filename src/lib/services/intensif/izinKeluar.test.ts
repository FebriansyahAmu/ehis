import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Tx } from "@/lib/db/prisma";

const palsu = vi.hoisted(() => ({
  kunjungan: vi.fn(), daftar: vi.fn(), cariStatus: vi.fn(), listAsalIgd: vi.fn(), listByKunjungan: vi.fn(), terapi: vi.fn(), ventilasi: vi.fn(), rekonsiliasi: vi.fn(),
}));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({ kunjungan: palsu.kunjungan, daftar: palsu.daftar }));
vi.mock("@/lib/dal/intensif/kriteriaIntensifDal", () => ({ cariStatus: palsu.cariStatus }));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({ listAsalIgd: palsu.listAsalIgd }));
vi.mock("@/lib/dal/resep/resepDal", () => ({ listByKunjungan: palsu.listByKunjungan }));
vi.mock("@/lib/dal/terapi/terapiDal", () => ({ list: palsu.terapi }));
vi.mock("@/lib/dal/ventilasi/ventilasiDal", () => ({ list: palsu.ventilasi }));
vi.mock("@/lib/dal/rekonsiliasi/rekonsiliasiDal", () => ({ list: palsu.rekonsiliasi }));
vi.mock("@/lib/services/obat/batasObatService", () => ({ penilaiBatas: async () => ({ kategori }: { kategori: string }) => (kategori === "Lewat" ? { sampai: new Date(0), otomatis: true } : null) }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: vi.fn() }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({ cariDpjp: vi.fn(), pastikanDokter: vi.fn() }));

import { rsParts } from "@/lib/time/rsTime";
import { pastikanBolehKeluar } from "./izinKeluar";

const tx = {} as Tx;
const MASUK = new Date("2027-01-01T00:00:00.000Z");
const pukul = (jam: number): Date => {
  const awal = new Date("2027-01-02T00:00:00.000Z");
  return new Date(awal.getTime() + ((jam - rsParts(awal).hour + 24) % 24) * 3_600_000);
};
const SIANG = pukul(10);
const MALAM = pukul(21);

const pindah = (isi: object = {}) => ({ kunjunganId: "k", dariKelas: "ICU", keKelas: "Kelas_1", lembarDiisiAt: SIANG, ...isi });
const obat = (id: string, isi: object = {}) => ({ id, namaObat: id, kodeObat: id, kategori: "Keras", dihentikanAt: null, ...isi });
const resep = (items: object[], isi: object = {}) => ({ id: "r", status: "Selesai", isObatPulang: false, createdAt: MASUK, items, ...isi });
const diputuskan = (createdAt: Date, ...ids: string[]) => ({ createdAt, obatList: ids.map((acuanId) => ({ acuanId, acuanJenis: "Obat", keputusan: "Lanjut" })) });
const infus = { id: "t1", jenis: "Cairan", status: "Aktif", instruksi: { cairan: "NaCl_09", mlPerJam: 80 }, instruksiAt: MASUK, catatan: [{ jenis: "Mulai", waktu: MASUK, data: {} }] };

beforeEach(() => {
  Object.values(palsu).forEach((f) => f.mockReset().mockResolvedValue([]));
  palsu.cariStatus.mockResolvedValue(null);
  palsu.kunjungan.mockResolvedValue({ id: "k", kelas: "ICU", dilayaniAt: MASUK, waktuKunjungan: MASUK, mutasi: [] });
});

describe("pastikanBolehKeluar", () => {
  it("melepas pasien yang syaratnya lengkap", async () => {
    palsu.listByKunjungan.mockResolvedValue([resep([obat("Ceftriaxone")])]);
    palsu.rekonsiliasi.mockResolvedValue([diputuskan(SIANG, "Ceftriaxone")]);
    expect(await pastikanBolehKeluar(pindah(), null, SIANG, tx)).toBeNull();
  });

  it("menahan pasien dan menyebut semua yang belum lengkap", async () => {
    palsu.listByKunjungan.mockResolvedValue([resep([obat("Ceftriaxone"), obat("Furosemid")])]);
    palsu.terapi.mockResolvedValue([infus]);
    palsu.rekonsiliasi.mockResolvedValue([diputuskan(SIANG, "Ceftriaxone")]);
    await expect(pastikanBolehKeluar(pindah({ lembarDiisiAt: null }), null, SIANG, tx)).rejects.toThrow(
      "Pasien belum bisa keluar dari ICU. Obat: Furosemid belum diputuskan. Infus dan alat: NaCl 0,9% 80 ml/jam belum diputuskan. Lembar transfer: Belum diisi. Lengkapi di menu Keluar Intensif pada rekam medisnya.",
    );
  });

  it("menahan pasien bila obatnya diputuskan sesudah lembar transfer diisi", async () => {
    palsu.listByKunjungan.mockResolvedValue([resep([obat("Ceftriaxone")])]);
    palsu.rekonsiliasi.mockResolvedValue([diputuskan(SIANG, "Ceftriaxone")]);
    await expect(pastikanBolehKeluar(pindah({ lembarDiisiAt: new Date(SIANG.getTime() - 60_000) }), null, SIANG, tx)).rejects.toThrow("Lembar transfer: Diisi sebelum obat dan infusnya diputuskan");
  });

  it("ikut memeriksa infus yang dimulai di IGD", async () => {
    palsu.listAsalIgd.mockResolvedValue([{ ranapId: "k", igd: { id: "igd", dilayaniAt: MASUK, waktuKunjungan: MASUK, akhirRawat: MASUK, ventilasi: [], mutasi: [] } }]);
    palsu.terapi.mockResolvedValue([infus]);
    await expect(pastikanBolehKeluar(pindah(), null, SIANG, tx)).rejects.toThrow("NaCl 0,9% 80 ml/jam belum diputuskan");
    expect(palsu.terapi).toHaveBeenCalledWith(["k", "igd"], tx);
  });

  it("tidak menghitung obat pulang, resep batal, dan obat yang sudah berhenti", async () => {
    palsu.listByKunjungan.mockResolvedValue([
      resep([obat("A", { dihentikanAt: MASUK }), obat("B", { kategori: "Lewat" })]), resep([obat("C")], { isObatPulang: true }), resep([obat("D")], { status: "Dibatalkan" }),
    ]);
    expect(await pastikanBolehKeluar(pindah(), null, SIANG, tx)).toBeNull();
  });

  it("tidak memakai keputusan dari perawatan intensif sebelumnya", async () => {
    palsu.kunjungan.mockResolvedValue({
      id: "k", kelas: "ICU", dilayaniAt: MASUK, waktuKunjungan: MASUK, mutasi: [{ id: "m", selesaiAt: new Date(SIANG.getTime() - 3_600_000), dariKelas: "Kelas_1", keKelas: "ICU" }],
    });
    palsu.listByKunjungan.mockResolvedValue([resep([obat("Ceftriaxone")])]);
    palsu.rekonsiliasi.mockResolvedValue([diputuskan(new Date(SIANG.getTime() - 7_200_000), "Ceftriaxone")]);
    await expect(pastikanBolehKeluar(pindah(), null, SIANG, tx)).rejects.toThrow("Ceftriaxone belum diputuskan");
  });

  it("mewajibkan penilaian keluar bila kriterianya sudah berlaku", async () => {
    palsu.cariStatus.mockResolvedValue({ id: "kriteria" });
    await expect(pastikanBolehKeluar(pindah(), null, SIANG, tx)).rejects.toThrow("Penilaian keluar: Belum dinilai");
    palsu.daftar.mockResolvedValue([{
      arah: "Keluar", jenisRuangan: "ICU", jawaban: null, mutasiId: null, memenuhi: true, dokter: "dr. Rina", disetujuiAt: SIANG, createdAt: new Date(SIANG.getTime() - 60_000),
    }]);
    expect(await pastikanBolehKeluar(pindah(), null, SIANG, tx)).toBeNull();
  });

  it("meminta alasan bila pasien dipindah malam hari ke bangsal", async () => {
    await expect(pastikanBolehKeluar(pindah(), null, MALAM, tx)).rejects.toThrow("Tulis alasannya");
    expect(await pastikanBolehKeluar(pindah(), "Bed untuk pasien darurat", MALAM, tx)).toBe("Bed untuk pasien darurat");
    expect(await pastikanBolehKeluar(pindah({ keKelas: "HCU" }), null, MALAM, tx)).toBeNull();
  });

  it("tidak menyimpan alasan malam bila pasien dipindah siang", async () => {
    expect(await pastikanBolehKeluar(pindah(), "Bed penuh", SIANG, tx)).toBeNull();
  });

  it("tidak memeriksa apa pun saat pasien pindah antar bangsal atau naik ke ICU", async () => {
    expect(await pastikanBolehKeluar(pindah({ dariKelas: "Kelas_2", lembarDiisiAt: null }), null, MALAM, tx)).toBeNull();
    expect(await pastikanBolehKeluar(pindah({ dariKelas: "HCU", keKelas: "ICU", lembarDiisiAt: null }), null, SIANG, tx)).toBeNull();
    expect(palsu.kunjungan).not.toHaveBeenCalled();
  });
});
