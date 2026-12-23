import { describe, expect, it } from "vitest";
import { batasWaktu, parseJam, periksaWaktu, samaDetik, type UrutanWaktu } from "./waktuTask";

const T0 = new Date(2026, 11, 23, 8, 0, 0).getTime();
const mnt = (n: number) => T0 + n * 60_000;
const urutan = (jenisPasien: UrutanWaktu["jenisPasien"], tasks: UrutanWaktu["tasks"]): UrutanWaktu => ({
  jenisPasien,
  tasks,
});

describe("koreksi waktu", () => {
  const baru = urutan("Baru", [
    { taskid: 1, waktu: mnt(0) + 500 },
    { taskid: 2, waktu: mnt(10) },
    { taskid: 3, waktu: mnt(30) },
  ]);

  it("dibatasi task terdekat sebelum dan sesudahnya", () => {
    expect(batasWaktu(baru, 2)).toEqual({
      min: { taskid: 1, waktu: mnt(0) + 500 },
      max: { taskid: 3, waktu: mnt(30) },
    });
  });

  it("menolak yang lebih awal, melewati, belum terjadi, dan tidak terbaca", () => {
    const galat = (id: 2 | 3, waktu: number, kini: number) => {
      const hasil = periksaWaktu(baru, id, waktu, kini);
      return hasil.ok ? null : hasil.error;
    };
    expect(galat(2, mnt(-1), mnt(60))).toBe("Lebih awal dari task 1");
    expect(galat(2, mnt(31), mnt(60))).toBe("Melewati task 3");
    expect(galat(3, mnt(45), mnt(40))).toBe("Waktu belum terjadi");
    expect(galat(3, Number.NaN, mnt(40))).toBe("Waktu tidak terbaca");
  });

  it("detik yang sama dengan task sebelahnya diterima dan disesuaikan milidetiknya", () => {
    expect(periksaWaktu(baru, 2, mnt(0), mnt(60))).toEqual({ ok: true, waktu: mnt(0) + 500 });
    expect(samaDetik(mnt(0), mnt(0) + 500)).toBe(true);
    expect(samaDetik(mnt(0), mnt(0) + 1000)).toBe(false);
  });

  it("task 99 tidak boleh mendahului task yang sudah tercatat", () => {
    const gugur = urutan("Lama", [
      { taskid: 3, waktu: mnt(1) },
      { taskid: 4, waktu: mnt(5) },
      { taskid: 99, waktu: mnt(9) },
    ]);
    expect(batasWaktu(gugur, 99)).toEqual({ min: { taskid: 4, waktu: mnt(5) }, max: undefined });
  });
});

describe("parseJam", () => {
  const pukul = (jam: number, menit: number, detik = 0) => new Date(2026, 11, 23, jam, menit, detik).getTime();

  it.each([
    ["8:05", pukul(8, 5)],
    ["08.05.30", pukul(8, 5, 30)],
    ["0805", pukul(8, 5)],
    [" 080530 ", pukul(8, 5, 30)],
    ["25:00", null],
    ["8", null],
    ["", null],
  ])("%j", (teks, hasil) => {
    expect(parseJam(teks, T0)).toBe(hasil);
  });
});
