import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findById: vi.fn(),
  updateStatus: vi.fn(),
  hitung: vi.fn(),
  uang: vi.fn(),
  findSpri: vi.fn(),
  pulihkanSpri: vi.fn(),
  lepasBed: vi.fn(),
  ditempati: vi.fn(),
  tempati: vi.fn(),
  antreFhir: vi.fn(),
  ikutiKunjungan: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: palsu.findById, updateStatus: palsu.updateStatus }));
vi.mock("@/lib/dal/billing/paymentDal", () => ({ jumlahDiterima: palsu.uang }));
vi.mock("@/lib/dal/kunjungan/catatanKlinisDal", () => ({ hitungCatatan: palsu.hitung }));
vi.mock("@/lib/dal/spri/spriDal", () => ({
  findConsumedByRiKunjungan: palsu.findSpri,
  revertConsumed: palsu.pulihkanSpri,
}));
vi.mock("@/lib/services/bedAllocationService", () => ({ bedAllocationService: { release: palsu.lepasBed, findOccupied: palsu.ditempati, occupy: palsu.tempati } }));
vi.mock("@/lib/dal/bedAllocationDal", () => ({}));
vi.mock("@/lib/services/fhir/outboxEnqueue", () => ({ enqueueEncounterSync: palsu.antreFhir }));
vi.mock("@/lib/services/clinicalScope", () => ({ assertUnitInScope: () => {} }));
vi.mock("@/lib/services/kunjunganMapper", () => ({ toKunjunganDTO: (k: object) => k }));
vi.mock("@/lib/services/antrean/antreanKunjunganService", () => ({
  antreanKunjunganService: { ikutiKunjungan: palsu.ikutiKunjungan },
}));

import type { Actor } from "@/lib/auth/actor";
import { jumlahkanCatatan } from "@/lib/kunjungan/catatanKlinis";
import { pembatalanService } from "./pembatalanService";

const LOKET = { isSuperuser: false, permissions: new Set(["registration.kunjungan:update"]) } as unknown as Actor;
const KLINIS = { isSuperuser: false, permissions: new Set(["clinical.rekammedis:update"]) } as unknown as Actor;
const KUNJUNGAN = { id: "k-1", version: 4, status: "Registered", antreanKodebooking: "261223ABCDEF" };
const ALASAN = "Pasien pindah rumah sakit";
const asesmen = (jumlah: number) => jumlahkanCatatan([{ kategori: "asesmen", jumlah }]);
const batalkan = (actor = LOKET, expectedVersion?: number) =>
  pembatalanService.batalkan("k-1", { alasan: ALASAN, expectedVersion }, actor);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findById.mockResolvedValue(KUNJUNGAN);
  palsu.updateStatus.mockResolvedValue(1);
  palsu.hitung.mockResolvedValue(asesmen(0));
  palsu.uang.mockResolvedValue(0);
  palsu.findSpri.mockResolvedValue(null);
});

describe("batalkan", () => {
  it("menyimpan alasan, melepas tempat tidur, dan menutup antreannya", async () => {
    await batalkan();
    expect(palsu.updateStatus).toHaveBeenCalledWith(
      "k-1",
      4,
      { status: "Cancelled", callState: "Idle", alasanBatal: ALASAN },
      expect.anything(),
    );
    expect(palsu.lepasBed).toHaveBeenCalledWith("k-1", expect.anything());
    expect(palsu.ikutiKunjungan).toHaveBeenCalledWith("k-1", "cancel", LOKET, expect.anything(), { alasan: ALASAN });
  });

  it("surat perintah rawat inap yang terpakai berlaku lagi", async () => {
    palsu.findSpri.mockResolvedValue({ id: "s-1", noReferensi: "REF-1" });
    await batalkan();
    expect(palsu.pulihkanSpri).toHaveBeenCalledWith("s-1", "Terbit", expect.anything());
  });

  it("bed yang dibawa pasien dari IGD kembali ke kunjungan IGD-nya", async () => {
    const IGD = { id: "igd-1", unit: "IGD", areaRawat: "Intensif", status: "Completed", disposisi: "Rawat_Inap", bedId: "b-1" };
    palsu.findById.mockImplementation(async (id: string) => (id === "igd-1" ? IGD : KUNJUNGAN));
    palsu.findSpri.mockResolvedValue({ id: "s-1", noReferensi: null, kunjunganId: "igd-1" });
    palsu.ditempati.mockResolvedValue({ bedId: "b-1" });
    await batalkan();
    expect(palsu.tempati).toHaveBeenCalledWith("b-1", "igd-1", expect.anything());
  });

  it.each([
    ["rekam medisnya sudah diisi", {}, 1, 0],
    ["pasien sudah membayar", {}, 0, 2_000_000],
    ["sudah selesai", { status: "Completed" }, 0, 0],
  ])("ditolak bila %s", async (_, ubah, catatan, uang) => {
    palsu.findById.mockResolvedValue({ ...KUNJUNGAN, ...ubah });
    palsu.hitung.mockResolvedValue(asesmen(catatan));
    palsu.uang.mockResolvedValue(uang);
    await expect(batalkan()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(palsu.updateStatus).not.toHaveBeenCalled();
    expect(palsu.lepasBed).not.toHaveBeenCalled();
  });

  it.each([
    ["pembayaran", palsu.uang, 0, 50_000],
    ["rekam medis", palsu.hitung, asesmen(0), asesmen(1)],
  ])("ditolak bila %s masuk saat kunjungannya sedang dibatalkan", async (_, sumber, sebelum, sesudah) => {
    sumber.mockResolvedValueOnce(sebelum).mockResolvedValue(sesudah);
    await expect(batalkan()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(palsu.updateStatus).toHaveBeenCalledOnce();
    expect(palsu.ikutiKunjungan).not.toHaveBeenCalled();
  });

  it("menolak data yang sudah diubah pihak lain", async () => {
    await expect(batalkan(LOKET, 3)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
    palsu.updateStatus.mockResolvedValue(0);
    await expect(batalkan(LOKET, 4)).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
    expect(palsu.ikutiKunjungan).not.toHaveBeenCalled();
  });

  it("yang sudah dipanggil ke poli hanya dibatalkan petugas loket", async () => {
    palsu.findById.mockResolvedValue({ ...KUNJUNGAN, status: "Queued" });
    await expect(batalkan(KLINIS)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(batalkan(LOKET)).resolves.toMatchObject({ id: "k-1" });
  });
});

describe("kelayakan", () => {
  it.each([
    ["Registered", 0, 0, true],
    ["Registered", 2, 0, false],
    ["Registered", 0, 50_000, false],
    ["Completed", 0, 0, false],
  ])("%s dengan %s catatan klinis dan uang %s → %s", async (status, catatan, uangDiterima, cancelable) => {
    palsu.findById.mockResolvedValue({ ...KUNJUNGAN, status });
    palsu.hitung.mockResolvedValue(asesmen(catatan));
    palsu.uang.mockResolvedValue(uangDiterima);
    await expect(pembatalanService.kelayakan("k-1", LOKET)).resolves.toMatchObject({ cancelable, uangDiterima });
  });
});
