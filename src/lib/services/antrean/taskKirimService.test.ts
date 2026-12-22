import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/antrean/antreanDal", () => ({}));
vi.mock("@/lib/dal/antrean/taskDal", () => ({}));
vi.mock("@/lib/services/bpjs/antreanRs", () => ({}));
vi.mock("@/lib/services/bpjs/referensiDpjp", () => ({ resolveKodeDpjpBpjs: vi.fn() }));
vi.mock("./slotHariIni", () => ({ terpakaiPerSlot: vi.fn() }));
vi.mock("./payloadTambah", () => ({ susunTambah: vi.fn() }));
vi.mock("@/lib/bpjs/server/config", () => ({ getBpjsConfig: () => ({ mode: "mock" }) }));
vi.mock("@/lib/bpjs/server/errors", () => ({ BpjsConfigError: class BpjsConfigError extends Error {} }));

import { BpjsConfigError } from "@/lib/bpjs/server/errors";
import { fixedClock } from "@/lib/core/clock";
import type { AntreanKirimEntity } from "@/lib/dal/antrean/antreanDal";
import type { HasilAntreanRs, PayloadTambahAntrean } from "@/lib/services/bpjs/antreanRs";
import { makeTaskKirimService } from "./taskKirimService";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const PAYLOAD = { kodebooking: "261223ABCDEF" } as PayloadTambahAntrean;
const ditolak = (kode: string | null, bisaDiulang = false): HasilAntreanRs => ({
  ok: false,
  kode,
  pesan: "Ditolak",
  bisaDiulang,
});

const antreanDal = { findUntukKirim: vi.fn(), tandaiDidaftarkan: vi.fn() };
const taskDal = { ambil: vi.fn(), simpanHasil: vi.fn(), listJatuhTempo: vi.fn(), pulihkanMacet: vi.fn() };
const antreanRs = { tambahAntrean: vi.fn(), perbaruiWaktu: vi.fn() };
const susun = vi.fn();
const service = makeTaskKirimService({ clock: fixedClock(KINI), antreanDal, taskDal, antreanRs, susun });

function siapkan(antrean: Partial<AntreanKirimEntity> = {}, task: Partial<AntreanKirimEntity["tasks"][number]> = {}) {
  antreanDal.findUntukKirim.mockResolvedValue({
    id: "a-1",
    kodebooking: "261223ABCDEF",
    sumber: "Onsite",
    didaftarkanMode: null,
    tasks: [{ id: "t-3", taskid: 3, waktu: KINI, percobaan: 0, terkirimAt: null, mode: null, ...task }],
    ...antrean,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  taskDal.listJatuhTempo.mockResolvedValue([{ id: "t-3", antreanId: "a-1" }]);
  taskDal.ambil.mockResolvedValue(true);
  antreanRs.tambahAntrean.mockResolvedValue({ ok: true });
  antreanRs.perbaruiWaktu.mockResolvedValue({ ok: true });
  susun.mockResolvedValue({ ok: true, payload: PAYLOAD });
  siapkan();
});

describe("prosesJatuhTempo", () => {
  it("mendaftarkan antrean dulu, baru mengirim waktunya", async () => {
    await service.prosesJatuhTempo(10);
    expect(antreanRs.tambahAntrean).toHaveBeenCalledWith(PAYLOAD);
    expect(antreanDal.tandaiDidaftarkan).toHaveBeenCalledWith("a-1", KINI, "mock");
    expect(antreanRs.perbaruiWaktu).toHaveBeenCalledWith({
      kodebooking: "261223ABCDEF",
      taskid: 3,
      waktu: KINI.getTime(),
    });
    expect(taskDal.simpanHasil).toHaveBeenCalledWith("t-3", expect.objectContaining({ kirim: "terkirim", mode: "mock" }));
  });

  it("antrean Mobile JKN tidak didaftarkan lagi", async () => {
    siapkan({ sumber: "MJKN" });
    await service.prosesJatuhTempo(10);
    expect(antreanRs.tambahAntrean).not.toHaveBeenCalled();
    expect(antreanRs.perbaruiWaktu).toHaveBeenCalledOnce();
  });

  it.each([
    ["mock", 0],
    ["sandbox", 1],
  ])("pendaftaran dari mode %s → didaftarkan ulang %i kali", async (didaftarkanMode, kali) => {
    siapkan({ didaftarkanMode });
    await service.prosesJatuhTempo(10);
    expect(antreanRs.tambahAntrean).toHaveBeenCalledTimes(kali);
    expect(antreanRs.perbaruiWaktu).toHaveBeenCalledOnce();
  });

  it("data yang kurang dicatat gagal tanpa memanggil BPJS", async () => {
    susun.mockResolvedValue({ ok: false, alasan: "NIK pasien belum diisi" });
    await service.prosesJatuhTempo(10);
    expect(antreanRs.tambahAntrean).not.toHaveBeenCalled();
    expect(antreanRs.perbaruiWaktu).not.toHaveBeenCalled();
    expect(taskDal.simpanHasil).toHaveBeenCalledWith(
      "t-3",
      expect.objectContaining({ kirim: "gagal", galat: "NIK pasien belum diisi" }),
    );
  });

  it("sudah terdaftar (208) dianggap berhasil dan lanjut mengirim waktu", async () => {
    antreanRs.tambahAntrean.mockResolvedValue(ditolak("208"));
    await service.prosesJatuhTempo(10);
    expect(antreanDal.tandaiDidaftarkan).toHaveBeenCalledOnce();
    expect(antreanRs.perbaruiWaktu).toHaveBeenCalledOnce();
  });

  it("208 pada pengiriman pertama berarti jawaban sebelumnya hilang", async () => {
    antreanRs.perbaruiWaktu.mockResolvedValue(ditolak("208"));
    await service.prosesJatuhTempo(10);
    expect(taskDal.simpanHasil).toHaveBeenLastCalledWith("t-3", expect.objectContaining({ kirim: "terkirim", galat: null }));
  });

  it.each(["208", "201"])("koreksi waktu yang ditolak (%s) tidak menahan task berikutnya", async (kode) => {
    antreanRs.perbaruiWaktu.mockResolvedValue(ditolak(kode));
    siapkan({ didaftarkanMode: "mock" }, { terkirimAt: KINI, mode: "mock" });
    await service.prosesJatuhTempo(10);
    expect(taskDal.simpanHasil).toHaveBeenLastCalledWith(
      "t-3",
      expect.objectContaining({ kirim: "terkirim", galat: "Koreksi waktu tidak diterima: Ditolak" }),
    );
  });

  it("diterima di mode lain tidak dihitung sebagai sudah diterima", async () => {
    antreanRs.perbaruiWaktu.mockResolvedValue(ditolak("201"));
    siapkan({}, { terkirimAt: KINI, mode: "sandbox" });
    await service.prosesJatuhTempo(10);
    expect(taskDal.simpanHasil).toHaveBeenLastCalledWith("t-3", expect.objectContaining({ kirim: "gagal" }));
  });

  it("gangguan jaringan dijadwalkan ulang", async () => {
    antreanRs.perbaruiWaktu.mockResolvedValue(ditolak(null, true));
    await service.prosesJatuhTempo(10);
    expect(taskDal.simpanHasil).toHaveBeenCalledWith(
      "t-3",
      expect.objectContaining({ kirim: "menunggu", percobaan: 1, jadwalAt: new Date(KINI.getTime() + 60_000) }),
    );
  });

  it("konfigurasi kosong menunda dan menghentikan putaran", async () => {
    taskDal.listJatuhTempo.mockResolvedValue([
      { id: "t-3", antreanId: "a-1" },
      { id: "t-9", antreanId: "a-2" },
    ]);
    antreanRs.tambahAntrean.mockRejectedValue(new BpjsConfigError("kosong"));
    await service.prosesJatuhTempo(10);
    expect(taskDal.ambil).toHaveBeenCalledOnce();
    expect(taskDal.simpanHasil).toHaveBeenCalledWith("t-3", expect.objectContaining({ kirim: "menunggu" }));
  });

  it("task yang sudah diambil proses lain dilewati", async () => {
    taskDal.ambil.mockResolvedValue(false);
    await service.prosesJatuhTempo(10);
    expect(antreanDal.findUntukKirim).not.toHaveBeenCalled();
  });
});
