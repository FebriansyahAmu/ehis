import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { LembarTransferInput } from "@/lib/schemas/mutasi";

const palsu = vi.hoisted(() => ({ ringkas: vi.fn(), findById: vi.fn(), saveLembar: vi.fn(), markSelesai: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (jalankan: (tx: object) => unknown) => jalankan({}) }));
vi.mock("@/lib/dal/mutasiDal", () => ({ findById: palsu.findById, saveLembar: palsu.saveLembar, markSelesai: palsu.markSelesai }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ kunci: vi.fn(), updateLokasi: vi.fn(), findById: async () => ({ id: "k", unit: "RawatInap", status: "InService" }) }));
vi.mock("@/lib/dal/ruanganDal", () => ({}));
vi.mock("@/lib/dal/bedAllocationDal", () => ({}));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({ listJawaban: async () => [] }));
vi.mock("@/lib/services/bedAllocationService", () => ({ bedAllocationService: { releaseOccupied: vi.fn(), occupyReservation: vi.fn() } }));
vi.mock("@/lib/services/fhir/outboxEnqueue", () => ({ enqueueEncounterSync: vi.fn() }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Dewi" }));
vi.mock("@/lib/services/batasTerapi/statusBerlaku", () => ({ ringkasResusitasi: palsu.ringkas }));
vi.mock("@/lib/services/intensif/izinKeluar", () => ({ pastikanBolehKeluar: async () => null }));
vi.mock("@/lib/services/intensif/izinMasuk", () => ({ pastikanDiterimaIntensif: vi.fn() }));

import { mutasiService } from "./mutasiService";

const PINDAH = new Date("2027-01-02T03:00:00.000Z");
const LEMBAR = { waktuTransfer: "2027-01-02T10:00", diagnosa: "Sepsis" } as LembarTransferInput;
const mutasi = (isi: object = {}) => ({
  id: "m", kunjunganId: "k", status: "Diajukan", version: 1, dariKelas: "ICU", keKelas: "Kelas_1", keRuanganId: "melati", keBedId: null, lembarTransfer: null, selesaiAt: null, diajukanAt: PINDAH, ...isi,
});

const simpan = () => mutasiService.simpanLembar("k", "m", LEMBAR, {} as Actor);
const lembarTersimpan = () => palsu.saveLembar.mock.calls[0][1];

beforeEach(() => {
  Object.values(palsu).forEach((f) => f.mockReset());
  palsu.ringkas.mockResolvedValue({ status: "TanpaRjp", terapi: ["Transfusi darah"] });
  palsu.saveLembar.mockResolvedValue(1);
  palsu.markSelesai.mockResolvedValue(1);
});

describe("status resusitasi di lembar transfer", () => {
  it("belum dicatat selama pasien belum pindah, karena masih bisa berubah", async () => {
    palsu.findById.mockResolvedValue(mutasi());
    await simpan();
    expect(lembarTersimpan()).not.toHaveProperty("resusitasi");
  });

  it("dicatat menurut keadaan saat pasien pindah", async () => {
    palsu.findById.mockResolvedValue(mutasi({ lembarTransfer: LEMBAR }));
    await mutasiService.selesai("k", "m", {} as Actor);
    expect(palsu.markSelesai.mock.calls[0][1].lembar).toMatchObject({ diagnosa: "Sepsis", resusitasi: { status: "TanpaRjp", terapi: ["Transfusi darah"] } });
  });

  it("lembar yang diisi sesudah pindah memakai status pada jam pindahnya", async () => {
    palsu.findById.mockResolvedValue(mutasi({ status: "Selesai", selesaiAt: PINDAH }));
    await simpan();
    expect(palsu.ringkas).toHaveBeenCalledWith("k", undefined, PINDAH);
    expect(lembarTersimpan()).toMatchObject({ resusitasi: { status: "TanpaRjp" } });
  });
});
