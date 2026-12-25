import { sudahMasukLagi } from "./masukLagi";
import { catatSegar, lupakanSegar } from "./segarSesi";

const SALURAN = "ehis.sesi";
const KUNCI_PEMILIK = "ehis.pemilik";

export const HALAMAN_MASUK = "/";
export const HALAMAN_AWAL = "/ehis-dashboard";

export type KabarSesi = { jenis: "keluar" } | { jenis: "masuk"; userId: string };

export function tujuanSesudahKabar(kabar: KabarSesi, userId: string | undefined): string | null {
  if (kabar.jenis === "keluar") return HALAMAN_MASUK;
  return kabar.userId === userId ? null : HALAMAN_AWAL;
}

function kabarkan(kabar: KabarSesi): void {
  if (typeof BroadcastChannel === "undefined") return;
  const saluran = new BroadcastChannel(SALURAN);
  saluran.postMessage(kabar);
  saluran.close();
}

function pakaiSimpananTab<T>(kerjakan: (simpanan: Storage) => T): T | null {
  try {
    return kerjakan(sessionStorage);
  } catch {
    return null;
  }
}

const kosongkanSimpananTab = () => pakaiSimpananTab((s) => s.clear());
const pemilikSimpananTab = () => pakaiSimpananTab((s) => s.getItem(KUNCI_PEMILIK));
const tandaiPemilik = (userId: string) => pakaiSimpananTab((s) => s.setItem(KUNCI_PEMILIK, userId));

function muatUlangKe(tujuan: string): void {
  window.addEventListener("beforeunload", (e) => e.stopImmediatePropagation(), { capture: true });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) window.location.replace(tujuan);
  });
  window.location.replace(tujuan);
}

export function lanjutkanSesi(userId: string): void {
  catatSegar();
  kabarkan({ jenis: "masuk", userId });
  sudahMasukLagi();
}

export function mulaiSesi(userId: string): void {
  catatSegar();
  kabarkan({ jenis: "masuk", userId });
  if (pemilikSimpananTab() !== userId) kosongkanSimpananTab();
  tandaiPemilik(userId);
  muatUlangKe(HALAMAN_AWAL);
}

export function akhiriSesi(): void {
  lupakanSegar();
  kabarkan({ jenis: "keluar" });
  kosongkanSimpananTab();
  muatUlangKe(HALAMAN_MASUK);
}

function cocokkanPemilik(userId: string): void {
  const pemilik = pemilikSimpananTab();
  if (pemilik === userId) return;
  if (pemilik !== null) {
    kosongkanSimpananTab();
    muatUlangKe(HALAMAN_AWAL);
  }
  tandaiPemilik(userId);
}

export function dengarkanSesi(userId: string | undefined): () => void {
  if (userId) cocokkanPemilik(userId);
  if (typeof BroadcastChannel === "undefined") return () => {};
  const saluran = new BroadcastChannel(SALURAN);
  saluran.onmessage = (e: MessageEvent<KabarSesi>) => {
    const tujuan = tujuanSesudahKabar(e.data, userId);
    if (!tujuan) return sudahMasukLagi();
    kosongkanSimpananTab();
    muatUlangKe(tujuan);
  };
  return () => saluran.close();
}
