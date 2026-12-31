import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { PutuskanKeluarInput } from "@/lib/schemas/intensif/keluar";

const palsu = vi.hoisted(() => ({
  kunjungan: vi.fn(), ruangan: vi.fn(), muatBahan: vi.fn(), kunci: vi.fn(), hentikan: vi.fn(), create: vi.fn(), findById: vi.fn(), getState: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (jalankan: (tx: object) => unknown) => jalankan({}) }));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({ kunjungan: palsu.kunjungan, ruangan: palsu.ruangan }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ kunci: vi.fn() }));
vi.mock("@/lib/dal/rekonsiliasi/rekonsiliasiDal", () => ({ create: palsu.create, findById: palsu.findById }));
vi.mock("@/lib/dal/resep/resepDal", () => ({ kunci: palsu.kunci }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "dr. Rina" }));
vi.mock("@/lib/services/mutasiService", () => ({ mutasiService: { getState: palsu.getState } }));
vi.mock("@/lib/services/resep/hentiObat", () => ({ hentikanDalam: palsu.hentikan }));
vi.mock("./bahanKeluar", () => ({ muatBahanKeluar: palsu.muatBahan, keKeadaan: () => ({ kriteriaBerlaku: false, penilaian: null, obat: [], alat: [], pindah: null }) }));
vi.mock("./dokterPemutus", async () => {
  const { Errors } = await import("@/lib/errors/appError");
  return { galatIsian: (fields: Record<string, string>) => Errors.validation(Object.values(fields)[0], { fields }) };
});
vi.mock("./penilaianIntensifService", () => ({ kePenilaianDTO: (p: unknown) => p }));

import { keluarIntensifService } from "./keluarIntensifService";

const KINI = new Date("2027-01-02T03:00:00.000Z");
const DOKTER = { userId: "u1", pegawaiId: "p1", isSuperuser: false, isGlobal: false, roles: ["Dokter"] } as unknown as Actor;
const PERAWAT = { ...DOKTER, roles: ["Perawat"] } as unknown as Actor;
const obat = (id: string, resepId = "r1") => ({ resepId, diresepkanAt: KINI, obat: { id, namaObat: id, dosis: "1 g", dosisSekali: null, signa: "2x1", rute: "IV", isHAM: false } });
const INFUS = { jenis: "Terapi", id: "infus", nama: "NaCl 0,9%", sejakAt: KINI };
const putusan = (id: string, isi: Partial<PutuskanKeluarInput["obat"][number]> = {}) => ({ id, keputusan: "Lanjut" as const, alasan: null, catatan: "", ...isi });
const kirim = (obatnya: PutuskanKeluarInput["obat"], actor = DOKTER, alat: PutuskanKeluarInput["alat"] = [{ jenis: "Terapi", id: "infus" }]) =>
  keluarIntensifService.putuskan("k", { obat: obatnya, alat, catatan: "" }, actor, "permintaan", KINI);

beforeEach(() => {
  Object.values(palsu).forEach((f) => f.mockReset());
  palsu.kunjungan.mockResolvedValue({ id: "k", status: "InService", ruanganId: "icu" });
  palsu.ruangan.mockResolvedValue({ id: "icu", nama: "ICU Lantai 2", locationType: "ICU" });
  palsu.muatBahan.mockResolvedValue({ masukAt: KINI, penilaian: null, obat: [obat("ceftriaxone"), obat("furosemid"), obat("heparin", "r2")], alat: [INFUS], keputusan: [], dilanjutkan: new Set() });
  palsu.kunci.mockImplementation(async (id: string) => ({ id, items: [{ id: "ceftriaxone" }, { id: "furosemid" }, { id: "heparin" }] }));
  palsu.getState.mockResolvedValue({ pending: null });
  palsu.findById.mockResolvedValue(null);
});

describe("putuskan obat dan infus saat keluar intensif", () => {
  it("menghentikan obat yang ditunda dan berhenti, lalu menyimpan semua keputusannya", async () => {
    await kirim([
      putusan("ceftriaxone"),
      putusan("furosemid", { keputusan: "Tunda", catatan: "Tensi rendah, nilai lagi besok" }),
      putusan("heparin", { keputusan: "Stop", alasan: "TerapiSelesai" }),
    ]);
    expect(palsu.hentikan.mock.calls.map(([, resep, item, henti]) => [resep.id, item.id, henti])).toEqual([
      ["r1", "furosemid", { alasan: "Ditunda", catatan: "Tensi rendah, nilai lagi besok" }],
      ["r2", "heparin", { alasan: "TerapiSelesai", catatan: undefined }],
    ]);
    const [tersimpan] = palsu.create.mock.calls[0];
    expect(tersimpan).toMatchObject({ id: "permintaan", fase: "transfer", petugas: "dr. Rina", authorUserId: "u1" });
    expect(tersimpan.obatList.map((o: { namaObat: string; keputusan: string; alasan?: string; acuan: object }) => [o.namaObat, o.keputusan, o.alasan ?? null, o.acuan])).toEqual([
      ["ceftriaxone", "Lanjut", null, { jenis: "Obat", id: "ceftriaxone" }],
      ["furosemid", "Tunda", "Tensi rendah, nilai lagi besok", { jenis: "Obat", id: "furosemid" }],
      ["heparin", "Stop", "Terapi selesai", { jenis: "Obat", id: "heparin" }],
      ["NaCl 0,9%", "Lanjut", null, { jenis: "Terapi", id: "infus" }],
    ]);
  });

  it("menolak bila ada obat atau infus yang belum diputuskan", async () => {
    await expect(kirim([putusan("ceftriaxone"), putusan("furosemid")], DOKTER, [])).rejects.toThrow("heparin, NaCl 0,9% belum diputuskan");
    expect(palsu.create).not.toHaveBeenCalled();
  });

  it("menolak obat yang sudah tidak berjalan", async () => {
    await expect(kirim(["ceftriaxone", "furosemid", "heparin", "lama"].map((id) => putusan(id)))).rejects.toThrow("sudah dihentikan");
  });

  it("hanya dokter yang memutuskan", async () => {
    await expect(kirim([putusan("ceftriaxone")], PERAWAT)).rejects.toThrow("hanya bisa diputuskan oleh dokter");
  });

  it("menunjuk obat yang alasannya belum ditulis", async () => {
    await expect(kirim([putusan("furosemid", { keputusan: "Tunda" })])).rejects.toMatchObject({ details: { fields: { furosemid: "Tulis alasannya dan kapan dinilai lagi" } } });
    expect(palsu.muatBahan).not.toHaveBeenCalled();
  });

  it("menolak pasien yang sudah tidak di ruangan intensif", async () => {
    palsu.ruangan.mockResolvedValue({ id: "melati", nama: "Melati", locationType: "RAWAT_INAP" });
    await expect(kirim([putusan("ceftriaxone")])).rejects.toThrow("tidak sedang dirawat di ruangan intensif");
  });

  it("tidak menghentikan obat dua kali bila kirimannya diulang", async () => {
    palsu.findById.mockResolvedValue({ id: "permintaan", kunjunganId: "k", authorUserId: "u1" });
    await kirim([putusan("ceftriaxone", { keputusan: "Stop", alasan: "TerapiSelesai" })]);
    expect(palsu.hentikan).not.toHaveBeenCalled();
    expect(palsu.create).not.toHaveBeenCalled();
  });
});
