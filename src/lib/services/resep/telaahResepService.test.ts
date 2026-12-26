import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findByIdWithKunjungan: vi.fn(),
  findKirimanTelaah: vi.fn(),
  transition: vi.fn(),
  createTelaah: vi.fn(),
  acuan: vi.fn(),
  alergi: vi.fn(),
  ginjal: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/resep/resepDal", () => palsu);
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Apt. Lia" }));
vi.mock("@/lib/services/alergi/alergiPasienService", () => ({ alergiPasienService: { muat: palsu.alergi } }));
vi.mock("@/lib/services/antrean/antreanKunjunganService", () => ({ antreanKunjunganService: { ikutiResep: vi.fn() } }));
vi.mock("@/lib/services/ginjal/fungsiGinjalService", () => ({ fungsiGinjalService: { muat: palsu.ginjal } }));
vi.mock("@/lib/services/obat/acuanObatService", () => ({ acuanObatService: { peta: palsu.acuan } }));
vi.mock("./rincianFarmasiService", () => ({ rincianFarmasiService: { rincian: async (id: string) => ({ id }) } }));

import type { Actor } from "@/lib/auth/actor";
import { FarmasiTelaahInput } from "@/lib/schemas/resep/resep";
import { makeTelaahResepService } from "./telaahResepService";

const APOTEKER = { userId: "u-1", pegawaiId: "p-1" } as unknown as Actor;
const PENISILIN = { allergen: "Penisilin", kategori: "Obat", severity: "Berat", status: "Aktif", reactions: ["Ruam"] };
const obat = (id: string, namaObat: string, dihentikanAt: Date | null = null) => ({ id, kodeObat: `OB-${id}`, namaObat, dihentikanAt });

const layanan = makeTelaahResepService();
const telaah = (ubahan: object = {}) => layanan.telaah("r-1", FarmasiTelaahInput.parse({
  result: "Disetujui", lulusAdministrasi: true, lulusFarmasetik: true, lulusKlinis: true, answers: {}, ...ubahan,
}), APOTEKER, "t-1");
const tersimpan = () => palsu.createTelaah.mock.calls[0]?.[0];
const resep = (...items: object[]) => palsu.findByIdWithKunjungan.mockResolvedValue({
  id: "r-1", kunjunganId: "k-1", status: "Diterima", kunjungan: { patientId: "pasien-1", pasien: { tanggalLahir: new Date("1960-01-01"), gender: "L" } }, items,
});

beforeEach(() => {
  vi.resetAllMocks();
  palsu.transition.mockResolvedValue(1);
  palsu.acuan.mockResolvedValue(new Map());
  palsu.alergi.mockResolvedValue({ daftar: [PENISILIN], dinyatakanTidakAda: false });
  palsu.ginjal.mockResolvedValue({ ginjal: null, berat: null, tinggi: null });
  resep(obat("a", "Ampisilin 1 g"));
});

describe("telaah resep", () => {
  it("obat segolongan dengan alergi pasien tidak bisa disetujui tanpa alasan", async () => {
    await expect(telaah()).rejects.toThrow("Pasien alergi Penisilin. Tulis alasan Ampisilin 1 g tetap diberikan");
    expect(palsu.createTelaah).not.toHaveBeenCalled();
    await telaah({ alasanAlergi: "Riwayat ruam ringan, dokter setuju" });
    expect(tersimpan()).toMatchObject({
      alergi: [{ namaObat: "Ampisilin 1 g", allergen: "Penisilin", dasar: "golongan" }], alasanAlergi: "Riwayat ruam ringan, dokter setuju",
    });
  });

  it("butir tanpa alergi tidak pernah tersimpan lulus selama obatnya cocok dengan alergi", async () => {
    const answers = { klinis: { "klin-rotd": true, "klin-duplikasi": true } };
    await telaah({ answers, alasanAlergi: "Dokter setuju" });
    expect(tersimpan()).toMatchObject({ lulusKlinis: false, answers: { klinis: { "klin-rotd": false, "klin-duplikasi": true } } });

    palsu.createTelaah.mockClear();
    palsu.alergi.mockResolvedValue({ daftar: [], dinyatakanTidakAda: true });
    await telaah({ answers });
    expect(tersimpan()).toMatchObject({ lulusKlinis: true, answers: { klinis: { "klin-rotd": true } }, alergi: null });
  });

  it("resep bisa dikembalikan tanpa alasan alergi, tetapi wajib alasan pengembalian", async () => {
    await expect(telaah({ result: "Dikembalikan" })).rejects.toThrow("Alasan pengembalian wajib diisi");
    await telaah({ result: "Dikembalikan", alasanKembali: "Pasien alergi penisilin" });
    expect(tersimpan()).toMatchObject({ hasil: "Dikembalikan", alergi: null, alasanAlergi: null });
  });

  it("obat yang sudah dihentikan dan alergi yang tidak terkait tidak menahan telaah", async () => {
    resep(obat("a", "Ampisilin 1 g", new Date()), obat("b", "Furosemid 40 mg"));
    await telaah({ alasanAlergi: "tidak dipakai" });
    expect(tersimpan()).toMatchObject({ alergi: null, alasanAlergi: null });
  });

  it("fungsi ginjal saat itu ikut tersimpan, juga bila resepnya dikembalikan", async () => {
    const ginjal = { kreatinin: 3.2, egfr: 20, derajat: "G4" };
    palsu.ginjal.mockResolvedValue({ ginjal, berat: null, tinggi: null });
    resep(obat("b", "Meropenem 1 g"));
    await telaah({ result: "Dikembalikan", alasanKembali: "eGFR 20, dosis perlu disesuaikan" });
    expect(tersimpan()).toMatchObject({ fungsiGinjal: ginjal });
    expect(palsu.ginjal).toHaveBeenCalledWith({ kunjunganId: "k-1", patientId: "pasien-1", tanggalLahir: new Date("1960-01-01"), gender: "L" });
  });

  it("obat dengan nama mirip wajib dikonfirmasi", async () => {
    resep(obat("b", "Dopamin 200 mg"));
    palsu.acuan.mockResolvedValue(new Map([["OB-b", { lasa: true, mirip: ["Dobutamin"] }]]));
    await expect(telaah()).rejects.toThrow("nama atau kemasan mirip");
    await telaah({ lasaKonfirmasi: true });
    expect(tersimpan()).toMatchObject({ lasaKonfirmasi: true });
  });
});
