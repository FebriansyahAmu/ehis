import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

const palsu = vi.hoisted(() => ({ daftar: vi.fn(), buat: vi.fn(), cari: vi.fn(), hapus: vi.fn(), dirawat: vi.fn() }));
vi.mock("@/lib/dal/batasTerapi/pertemuanDal", () => palsu);
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "dr. Rina" }));
vi.mock("./statusBerlaku", () => ({ muatPerawatan: async () => ({ perawatan: { kunjunganIds: ["igd", "ranap"] } }), pastikanDirawat: palsu.dirawat }));

import { bacaWaktu, pertemuanService } from "./pertemuanService";

const KINI = new Date("2027-01-02T03:00:00.000Z");
const PENULIS = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const baris = { id: "a", kunjunganId: "igd", waktu: KINI, peserta: "Anak pasien", informasi: "Kondisi memburuk", pertanyaan: null, keputusan: null, berikutnyaAt: null, oleh: "dr. Rina", authorUserId: "u1", deletedAt: null };

beforeEach(() => {
  Object.values(palsu).forEach((f) => f.mockReset());
  palsu.cari.mockResolvedValue(baris);
  palsu.hapus.mockResolvedValue(true);
});

describe("pertemuan keluarga", () => {
  it("menolak waktu yang belum terjadi", () => {
    expect(() => bacaWaktu({ waktu: "2027-01-03T03:00:00.000Z", berikutnya: "" }, KINI)).toThrow();
  });

  it("pertemuan berikutnya harus sesudah pertemuan ini", () => {
    expect(() => bacaWaktu({ waktu: "2027-01-02T02:00:00.000Z", berikutnya: "2027-01-02T01:00:00.000Z" }, KINI)).toThrow();
    expect(bacaWaktu({ waktu: "2027-01-02T02:00:00.000Z", berikutnya: "" }, KINI).berikutnyaAt).toBeNull();
  });

  it("catatan dari IGD bisa dihapus penulisnya lewat rawat inapnya", async () => {
    await pertemuanService.hapus("ranap", "a", { alasan: "Salah pasien" }, PENULIS, KINI);
    expect(palsu.cari).toHaveBeenCalledWith("a", ["igd", "ranap"]);
    expect(palsu.hapus).toHaveBeenCalledWith("a", "Salah pasien", KINI);
  });

  it("tidak bisa dicatat sesudah pasien pulang", async () => {
    palsu.dirawat.mockImplementation(() => { throw new Error("selama pasien dirawat"); });
    const isi = { waktu: "2027-01-02T02:00:00.000Z", berikutnya: "", peserta: "Anak", informasi: "Kondisi", pertanyaan: "", keputusan: "" };
    await expect(pertemuanService.catat("ranap", isi, PENULIS, undefined, KINI)).rejects.toThrow("selama pasien dirawat");
    expect(palsu.buat).not.toHaveBeenCalled();
  });

  it("petugas lain tidak bisa menghapus", async () => {
    await expect(pertemuanService.hapus("ranap", "a", { alasan: "x" }, { ...PENULIS, userId: "u2" } as Actor)).rejects.toThrow("hanya bisa dihapus oleh dr. Rina");
    expect(palsu.hapus).not.toHaveBeenCalled();
  });
});
