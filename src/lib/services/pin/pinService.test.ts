import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/crypto/password", () => ({
  hashPassword: (teks: string) => `hash(${teks})`,
  verifyPassword: (teks: string, hash: string) => hash === `hash(${teks})`,
}));
vi.mock("@/lib/crypto/pii", () => ({ hashPii: (teks: string) => teks }));
const gagalMasuk = vi.hoisted(() => vi.fn());
vi.mock("@/lib/dal/authDal", () => ({ incFailedLogin: gagalMasuk }));
vi.mock("@/lib/dal/pin/pinDal", () => ({}));

import type { Actor } from "@/lib/auth/actor";
import type * as asliDal from "@/lib/dal/pin/pinDal";
import { makePinService } from "./pinService";

const KINI = new Date("2026-12-26T02:00:00Z");
const DEWI = { userId: "akun-2", pegawaiId: "p-2" } as unknown as Actor;
const PIN = "482915";
const AKUN = {
  id: "akun-2", status: "Active", passwordHash: "hash(sandi-dewi)", pinHash: `hash(pin|akun-2|${PIN})`, pinDiaturAt: KINI, lockedUntil: null as Date | null, failedLoginCount: 0,
  pegawai: { tanggalLahir: new Date("1985-09-17T00:00:00Z") },
};

const dal = { findAkun: vi.fn(), mulaiPercobaan: vi.fn(), percobaanBerhasil: vi.fn(), simpanPin: vi.fn(), hapusPin: vi.fn() };
const layanan = makePinService({ dal: dal as unknown as typeof asliDal, clock: { now: () => KINI } });
const konfirmasi = (pin = PIN, sandi?: string) => layanan.konfirmasi("p-2", { pin, sandi });

beforeEach(() => {
  vi.resetAllMocks();
  dal.findAkun.mockResolvedValue(AKUN);
  dal.mulaiPercobaan.mockResolvedValue(1);
});

describe("konfirmasi dengan PIN", () => {
  it("PIN yang cocok diterima dan menghapus hitungan salah", async () => {
    await konfirmasi();
    expect(dal.percobaanBerhasil).toHaveBeenCalledWith("akun-2");
  });

  it("percobaan dihitung sebelum PIN diperiksa, dan terkunci lima belas menit tiap lima kali salah", async () => {
    await expect(konfirmasi("739164")).rejects.toMatchObject({ httpStatus: 422, details: { fields: { pin: "PIN-nya tidak cocok" } } });
    expect(dal.mulaiPercobaan).toHaveBeenCalledWith("akun-2", KINI, { kunciTiap: 5, terkunciSampai: new Date("2026-12-26T02:15:00Z") });
    expect(dal.percobaanBerhasil).not.toHaveBeenCalled();
    dal.mulaiPercobaan.mockResolvedValue(null);
    await expect(konfirmasi()).rejects.toThrow("Akunnya tetap bisa dipakai masuk");
  });

  it("PIN dihapus sesudah sepuluh kali salah berturut-turut", async () => {
    dal.mulaiPercobaan.mockResolvedValue(9);
    await expect(konfirmasi("739164")).rejects.toThrow("tidak cocok");
    expect(dal.hapusPin).not.toHaveBeenCalled();
    dal.mulaiPercobaan.mockResolvedValue(10);
    await expect(konfirmasi("739164")).rejects.toThrow("PIN ini dihapus");
    expect(dal.hapusPin).toHaveBeenCalledWith("akun-2");
  });

  it("petugas tanpa akun, tanpa PIN, atau yang akunnya nonaktif tidak bisa mengonfirmasi", async () => {
    dal.findAkun.mockResolvedValue({ ...AKUN, pinHash: null });
    await expect(konfirmasi()).rejects.toThrow("belum punya PIN");
    expect(dal.mulaiPercobaan).not.toHaveBeenCalled();
    dal.findAkun.mockResolvedValue({ ...AKUN, status: "Suspended" });
    await expect(konfirmasi()).rejects.toThrow("tidak aktif");
    dal.findAkun.mockResolvedValue(null);
    await expect(konfirmasi()).rejects.toThrow("belum punya akun");
  });
});

describe("membuat PIN", () => {
  it("wajib dengan kata sandi akunnya sendiri, dan PIN tersimpan terikat ke akun itu", async () => {
    await expect(konfirmasi("639174", "salah")).rejects.toMatchObject({ details: { fields: { sandi: "Kata sandinya tidak cocok" } } });
    expect(dal.simpanPin).not.toHaveBeenCalled();
    await konfirmasi("639174", "sandi-dewi");
    expect(dal.simpanPin).toHaveBeenCalledWith("akun-2", "hash(pin|akun-2|639174)", KINI);
  });

  it("kata sandi yang salah dihitung bersama percobaan masuk, dan akun yang terkunci tidak diperiksa", async () => {
    await expect(konfirmasi("639174", "salah")).rejects.toThrow("tidak cocok");
    expect(gagalMasuk).toHaveBeenLastCalledWith("akun-2", null);
    dal.findAkun.mockResolvedValue({ ...AKUN, failedLoginCount: 4 });
    await expect(konfirmasi("639174", "salah")).rejects.toThrow("tidak cocok");
    expect(gagalMasuk).toHaveBeenLastCalledWith("akun-2", new Date("2026-12-26T02:15:00Z"));
    dal.findAkun.mockResolvedValue({ ...AKUN, lockedUntil: new Date("2026-12-26T02:10:00Z") });
    await expect(konfirmasi("639174", "sandi-dewi")).rejects.toThrow("terkunci sementara");
    expect(dal.simpanPin).not.toHaveBeenCalled();
  });

  it("PIN yang sedang terkunci bisa langsung diganti oleh pemiliknya", async () => {
    dal.mulaiPercobaan.mockResolvedValue(null);
    await konfirmasi("639174", "sandi-dewi");
    expect(dal.simpanPin).toHaveBeenCalledOnce();
  });

  it("menolak PIN yang mudah ditebak sebelum kata sandinya diperiksa", async () => {
    await expect(layanan.atur({ sandi: "sandi-dewi", pin: "170985" }, DEWI)).rejects.toThrow("tanggal lahir");
    await expect(layanan.atur({ sandi: "salah", pin: "170985" }, DEWI)).rejects.toThrow("tanggal lahir");
    expect(gagalMasuk).not.toHaveBeenCalled();
    await expect(layanan.atur({ sandi: "sandi-dewi", pin: "639174" }, DEWI)).resolves.toEqual({ diaturAt: KINI.toISOString() });
  });
});
