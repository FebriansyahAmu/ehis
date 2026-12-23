import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/antrean/siaranDal", () => ({ dengarkanAntrean: () => () => undefined }));
vi.mock("./displayService", () => ({ displayService: {} }));

import type { Pendengar } from "@/lib/db/pendengar";
import type { DisplayDTO, IsiDisplay } from "@/lib/schemas/antrean/display";
import { makeSiaranDisplay } from "./siaranDisplay";

const isi = (menunggu: number): IsiDisplay => ({ panggilan: [], menunggu: { Admisi: menunggu, Poli: 0, Farmasi: 0 } });
const menunggu = (data: string) => (JSON.parse(data) as DisplayDTO).menunggu.Admisi;

function siapkan(ambil: () => Promise<IsiDisplay>) {
  const lepas = vi.fn();
  let pendengar: Pendengar | undefined;
  const dengarkan = vi.fn((p: Pendengar) => {
    pendengar = p;
    return lepas;
  });
  const siaran = makeSiaranDisplay({ ambil, dengarkan });
  const layar = () => {
    const diterima: number[] = [];
    const tutup = siaran.langganan(
      (data) => diterima.push(menunggu(data)),
      (isiTerkini) => isiTerkini,
    );
    return { diterima, tutup };
  };
  return { siaran, lepas, dengarkan, layar, beritahu: () => pendengar?.onPesan() };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("siaranDisplay", () => {
  it("satu koneksi database untuk semua layar, dilepas saat layar terakhir pergi", async () => {
    const { layar, dengarkan, lepas } = siapkan(async () => isi(1));
    const a = layar();
    await vi.advanceTimersByTimeAsync(10);
    const b = layar();
    expect(dengarkan).toHaveBeenCalledTimes(1);
    expect([a.diterima, b.diterima]).toEqual([[1], [1]]);
    a.tutup();
    a.tutup();
    expect(lepas).not.toHaveBeenCalled();
    b.tutup();
    expect(lepas).toHaveBeenCalledTimes(1);
  });

  it("pemberitahuan beruntun digabung, dan isi yang sama tidak dikirim ulang", async () => {
    let n = 1;
    const ambil = vi.fn(async () => isi(n));
    const { layar, beritahu } = siapkan(ambil);
    const { diterima } = layar();
    await vi.advanceTimersByTimeAsync(10);
    n = 2;
    beritahu();
    beritahu();
    beritahu();
    await vi.advanceTimersByTimeAsync(200);
    beritahu();
    await vi.advanceTimersByTimeAsync(200);
    expect(diterima).toEqual([1, 2]);
    expect(ambil).toHaveBeenCalledTimes(3);
  });

  it("perubahan saat pemuatan berjalan memicu pemuatan ulang", async () => {
    const selesaikan: ((v: IsiDisplay) => void)[] = [];
    const { layar, beritahu } = siapkan(() => new Promise((r) => selesaikan.push(r)));
    const { diterima } = layar();
    beritahu();
    await vi.advanceTimersByTimeAsync(200);
    expect(selesaikan).toHaveLength(1);
    selesaikan[0](isi(1));
    await vi.advanceTimersByTimeAsync(10);
    selesaikan[1](isi(2));
    await vi.advanceTimersByTimeAsync(10);
    expect(diterima).toEqual([1, 2]);
  });

  it("gagal memuat dicoba lagi pada penyegaran berkala", async () => {
    const galat = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ambil = vi.fn(async () => isi(4));
    ambil.mockRejectedValueOnce(new Error("database mati"));
    const { layar } = siapkan(ambil);
    const { diterima } = layar();
    await vi.advanceTimersByTimeAsync(60_200);
    expect(diterima).toEqual([4]);
    galat.mockRestore();
  });

  it("isi yang datang sesudah semua layar pergi tidak menahan layar berikutnya", async () => {
    const selesaikan: ((v: IsiDisplay) => void)[] = [];
    const { layar } = siapkan(() => new Promise((r) => selesaikan.push(r)));
    layar().tutup();
    selesaikan[0](isi(7));
    await vi.advanceTimersByTimeAsync(10);
    const { diterima } = layar();
    selesaikan[1](isi(7));
    await vi.advanceTimersByTimeAsync(10);
    expect(diterima).toEqual([7]);
  });

  it("setiap layar hanya menerima pilihannya, dan hanya saat pilihannya berubah", async () => {
    let sumber = { satu: 1, dua: 1 };
    let beritahu = () => {};
    const siaran = makeSiaranDisplay<typeof sumber>({
      ambil: async () => sumber,
      dengarkan: (p) => {
        beritahu = p.onPesan;
        return () => undefined;
      },
    });
    const satu: number[] = [];
    const dua: number[] = [];
    siaran.langganan((data) => satu.push(menunggu(data)), (s) => isi(s.satu));
    siaran.langganan((data) => dua.push(menunggu(data)), (s) => isi(s.dua));
    await vi.advanceTimersByTimeAsync(10);
    sumber = { satu: 1, dua: 5 };
    beritahu();
    await vi.advanceTimersByTimeAsync(200);
    expect([satu, dua]).toEqual([[1], [1, 5]]);
  });

  it("jumlah layar dibatasi", () => {
    const { layar } = siapkan(async () => isi(1));
    for (let i = 0; i < 100; i += 1) layar();
    expect(layar).toThrow("Terlalu banyak layar");
  });
});
