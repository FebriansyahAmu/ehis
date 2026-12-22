import { describe, expect, it } from "vitest";
import { batasWaktu, keadaanKirim, lamaTahap, parseJam, periksaWaktu, ringkasMonitor, tungguSampaiPoli, urutanTask, urutkanMonitor } from "./monitorTask";
import type { AntreanRecord, KirimStatus, TaskId } from "./types";

const T0 = new Date(2026, 11, 22, 8, 0, 0).getTime();
const mnt = (n: number) => T0 + n * 60_000;

function rec(kode: string, jenis: "Baru" | "Lama", tasks: [TaskId, number, KirimStatus?][], createdAt = T0): AntreanRecord {
  return {
    kodebooking: kode, tanggal: "", jenisPasien: jenis, sumber: "Onsite", caraBayar: "Umum", pasien: { nama: kode }, poli: "", dokter: "",
    nomorAntrean: kode, angkaAntrean: 1, status: "MenungguPoli", createdAt,
    tasks: tasks.map(([taskid, waktu, kirim = "terkirim"]) => ({ taskid, waktu, kirim, attempts: 1 })),
  };
}

describe("ringkasan kirim", () => {
  it("gagal menang atas antre; tanpa task = kosong", () => {
    expect(keadaanKirim(rec("a", "Lama", [[3, T0, "gagal"], [4, T0, "pending"]]).tasks)).toBe("gagal");
    expect(keadaanKirim([])).toBe("kosong");
  });

  it("kepatuhan dibulatkan ke bawah & null tanpa task", () => {
    const banyak = Array.from({ length: 299 }, (_, i) => rec(`x${i}`, "Lama", [[3, T0]]));
    expect(ringkasMonitor([...banyak, rec("g", "Lama", [[3, T0, "gagal"]])]).kepatuhan).toBe(99);
    expect(ringkasMonitor([rec("k", "Baru", [])]).kepatuhan).toBeNull();
  });

  it("urut: gagal → antre → lengkap, lalu terbaru", () => {
    const list = [rec("lama", "Lama", [[3, T0]], 1), rec("baru", "Lama", [[3, T0]], 2), rec("antre", "Lama", [[3, T0, "pending"]], 0), rec("gagal", "Lama", [[3, T0, "gagal"]], 0)];
    expect(urutkanMonitor(list).map((r) => r.kodebooking)).toEqual(["gagal", "antre", "baru", "lama"]);
  });

  it("task 99 hanya muncul bila terjadi", () => {
    expect(urutanTask(rec("a", "Lama", [[3, T0]]))).toEqual([3, 4, 5, 6, 7]);
    expect(urutanTask(rec("a", "Lama", [[99, T0]]))).toEqual([3, 4, 5, 6, 7, 99]);
  });
});

describe("lama tahap", () => {
  const list = [rec("a", "Lama", [[3, mnt(0)], [4, mnt(20)]]), rec("b", "Lama", [[3, mnt(0)], [4, mnt(70)]]), rec("c", "Baru", [[1, mnt(0)], [2, mnt(10)], [3, mnt(15)], [4, mnt(60)]])];

  it("median per tahap; tahap tanpa data = null", () => {
    const l = Object.fromEntries(lamaTahap(list).map((t) => [t.key, t]));
    expect(l["tunggu-poli"].median).toBe(45 * 60_000);
    expect(l["tunggu-poli"].n).toBe(3);
    expect(l["layan-farmasi"].median).toBeNull();
  });

  it("tunggu sampai poli dihitung dari task pertama jenis pasien", () => {
    expect(tungguSampaiPoli(list)).toEqual({ n: 3, tepat: 2 });
  });
});

describe("koreksi waktu", () => {
  const r = rec("a", "Baru", [[1, mnt(0) + 500], [2, mnt(10)], [3, mnt(30)]]);

  it("batas = tetangga terdekat", () => {
    expect(batasWaktu(r, 2)).toEqual({ min: { taskid: 1, waktu: mnt(0) + 500 }, max: { taskid: 3, waktu: mnt(30) } });
  });

  it("menolak lebih awal, melewati, dan masa depan", () => {
    expect(periksaWaktu(r, 2, mnt(-1), mnt(60))).toMatchObject({ ok: false, error: "Lebih awal dari task 1" });
    expect(periksaWaktu(r, 2, mnt(31), mnt(60))).toMatchObject({ ok: false, error: "Melewati task 3" });
    expect(periksaWaktu(r, 3, mnt(45), mnt(40))).toMatchObject({ ok: false, error: "Waktu belum terjadi" });
  });

  it("detik yang sama dengan tetangga dijepit, bukan ditolak", () => {
    expect(periksaWaktu(r, 2, mnt(0), mnt(60))).toEqual({ ok: true, waktu: mnt(0) + 500 });
  });

  it("task 99 dibatasi semua task sebelumnya", () => {
    expect(batasWaktu(rec("a", "Lama", [[3, mnt(1)], [4, mnt(5)], [99, mnt(9)]]), 99)).toEqual({ min: { taskid: 4, waktu: mnt(5) } });
  });

  it("membaca beberapa cara tulis jam", () => {
    const d = (j: number, m: number, s = 0) => new Date(2026, 11, 22, j, m, s).getTime();
    expect(parseJam("8:05", T0)).toBe(d(8, 5));
    expect(parseJam("08.05.30", T0)).toBe(d(8, 5, 30));
    expect(parseJam("080530", T0)).toBe(d(8, 5, 30));
    expect(parseJam("25:00", T0)).toBeNull();
    expect(parseJam("8", T0)).toBeNull();
  });
});
