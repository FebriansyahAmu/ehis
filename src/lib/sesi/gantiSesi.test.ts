import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  akhiriSesi, dengarkanSesi, HALAMAN_AWAL, HALAMAN_MASUK, lanjutkanSesi, mulaiSesi, tujuanSesudahKabar,
} from "./gantiSesi";
import { mintaMasukLagi, siapMenjawab } from "./masukLagi";

class SaluranTiruan {
  static semua: SaluranTiruan[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  tertutup = false;
  constructor(readonly nama: string) {
    SaluranTiruan.semua.push(this);
  }
  postMessage(data: unknown) {
    SaluranTiruan.semua
      .filter((s) => s !== this && s.nama === this.nama && !s.tertutup)
      .forEach((s) => s.onmessage?.({ data }));
  }
  close() {
    this.tertutup = true;
  }
}

const replace = vi.fn();
const clear = vi.fn();
let simpanan: Map<string, string>;
let peristiwa: EventTarget;
let pasang: ReturnType<typeof vi.fn<EventTarget["addEventListener"]>>;

beforeEach(() => {
  SaluranTiruan.semua = [];
  replace.mockClear();
  simpanan = new Map([["draf", "isi"]]);
  clear.mockReset().mockImplementation(() => simpanan.clear());
  peristiwa = new EventTarget();
  pasang = vi.fn(peristiwa.addEventListener.bind(peristiwa));
  vi.stubGlobal("BroadcastChannel", SaluranTiruan);
  vi.stubGlobal("sessionStorage", {
    clear,
    getItem: (kunci: string) => simpanan.get(kunci) ?? null,
    setItem: (kunci: string, nilai: string) => simpanan.set(kunci, nilai),
  });
  vi.stubGlobal("window", {
    location: { replace },
    addEventListener: pasang,
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("tujuanSesudahKabar", () => {
  it("logout berlaku untuk siapa pun", () => {
    expect(tujuanSesudahKabar({ jenis: "keluar" }, "a")).toBe(HALAMAN_MASUK);
    expect(tujuanSesudahKabar({ jenis: "keluar" }, undefined)).toBe(HALAMAN_MASUK);
  });

  it("login akun yang sama membiarkan tab lain", () => {
    expect(tujuanSesudahKabar({ jenis: "masuk", userId: "a" }, "a")).toBeNull();
  });

  it("login akun lain atau akun yang belum dikenal memuat ulang tab lain", () => {
    expect(tujuanSesudahKabar({ jenis: "masuk", userId: "b" }, "a")).toBe(HALAMAN_AWAL);
    expect(tujuanSesudahKabar({ jenis: "masuk", userId: "b" }, undefined)).toBe(HALAMAN_AWAL);
  });
});

describe("pergantian sesi", () => {
  it("logout mengosongkan simpanan tab dan memuat ulang halaman", () => {
    akhiriSesi();
    expect(clear).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith(HALAMAN_MASUK);
  });

  it("tetap memuat ulang walau simpanan tab diblokir browser", () => {
    clear.mockImplementation(() => {
      throw new Error("diblokir");
    });
    mulaiSesi("a");
    expect(replace).toHaveBeenCalledWith(HALAMAN_AWAL);
  });

  it("masuk lagi dengan akun yang sama mempertahankan draf, akun lain mengosongkannya", () => {
    dengarkanSesi("a")();
    mulaiSesi("a");
    expect(simpanan.get("draf")).toBe("isi");
    mulaiSesi("b");
    expect(simpanan.has("draf")).toBe(false);
  });

  it("masuk lagi di satu tab melanjutkan permintaan yang menunggu di tab lain tanpa memuat ulang", async () => {
    const berhenti = siapMenjawab();
    const menunggu = mintaMasukLagi();
    dengarkanSesi("a");
    new SaluranTiruan("ehis.sesi").postMessage({ jenis: "masuk", userId: "a" });
    await expect(menunggu).resolves.toBe(true);
    lanjutkanSesi("a");
    expect(replace).not.toHaveBeenCalled();
    expect(simpanan.get("draf")).toBe("isi");
    berhenti();
  });

  it("tab yang terlewat kabar ganti akun mengosongkan simpanan lama lalu memuat ulang sekali", () => {
    dengarkanSesi("a")();
    expect(replace).not.toHaveBeenCalled();
    dengarkanSesi("b")();
    expect(simpanan.has("draf")).toBe(false);
    dengarkanSesi("b")();
    expect(replace).toHaveBeenCalledExactlyOnceWith(HALAMAN_AWAL);
  });

  it("peringatan tinggalkan halaman tidak bisa menahan logout", () => {
    const tahan = vi.fn();
    akhiriSesi();
    peristiwa.addEventListener("beforeunload", tahan);
    peristiwa.dispatchEvent(new Event("beforeunload"));
    expect(tahan).not.toHaveBeenCalled();
    expect(pasang).toHaveBeenCalledWith("beforeunload", expect.any(Function), { capture: true });
  });

  it("halaman yang dipulihkan lewat tombol Kembali dimuat ulang", () => {
    akhiriSesi();
    replace.mockClear();
    peristiwa.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
    expect(replace).not.toHaveBeenCalled();
    peristiwa.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    expect(replace).toHaveBeenCalledWith(HALAMAN_MASUK);
  });

  it("tab lain ikut keluar, dan berhenti mendengarkan sesudah dilepas", () => {
    const lepas = dengarkanSesi("a");
    akhiriSesi();
    expect(replace).toHaveBeenCalledTimes(2);
    lepas();
    replace.mockClear();
    akhiriSesi();
    expect(replace).toHaveBeenCalledTimes(1);
  });
});
