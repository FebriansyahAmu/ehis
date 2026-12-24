import { describe, expect, it } from "vitest";
import { urutanTask } from "@/lib/antrean/aturan/task";
import { antreanUji, taskUji } from "@/lib/antrean/papan/contohUji";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { KirimTask, TaskId } from "@/lib/schemas/antrean/nilai";
import {
  keadaanKirim,
  keadaanTask,
  lamaTahap,
  penahanKirim,
  perluKirimUlang,
  ringkasMonitor,
  sebabTertahan,
  terlambatKirim,
  tungguSampaiPoli,
  urutkanMonitor,
} from "./monitoring";

const jam = (menit: number) => new Date(Date.UTC(2026, 11, 23, 1, menit)).toISOString();
const antrean = (id: string, tasks: [TaskId, number, KirimTask?][], isi: Partial<AntreanDTO> = {}) =>
  antreanUji({
    id,
    createdAt: jam(0),
    jenisPasien: "Lama",
    tasks: tasks.map(([taskid, menit, kirim]) => taskUji(taskid, jam(menit), kirim)),
    ...isi,
  });

describe("sebab task tertahan", () => {
  const dokter = { id: "d-1", nama: "dr. A" };
  const poli = (kodeBpjs: string | null) => ({ id: "p-1", kode: "INT", kodeBpjs, nama: "Interna", locationId: "r-1" });

  it.each([
    ["poli belum dipilih", "tertahan", null, null, "pendaftaran"],
    ["dokter belum dipilih", "tertahan", poli("INT"), null, "pendaftaran"],
    ["kode poli BPJS kosong", "tertahan", poli(null), dokter, "kodePoli"],
    ["tidak ada yang tertahan", "terkirim", poli(null), dokter, null],
  ] as const)("%s", (_, kirim, tujuan, dpjp, sebab) => {
    expect(sebabTertahan(antrean("a", [[3, 0, kirim]], { poli: tujuan, dokter: dpjp }))).toBe(sebab);
  });
});

describe("keadaan kiriman", () => {
  const keadaan = (...kirim: KirimTask[]) => keadaanKirim(kirim.map((k) => taskUji(3, jam(0), k)));

  it("yang perlu tindakan menang atas yang sedang berjalan", () => {
    expect(keadaan("terkirim", "menunggu", "gagal")).toBe("gagal");
    expect(keadaan("terkirim", "diproses", "tertahan")).toBe("antre");
    expect(keadaan("terkirim", "tertahan")).toBe("tertahan");
    expect(keadaan("terkirim", "dilewati")).toBe("lengkap");
    expect(keadaan("dilewati")).toBe("dilewati");
  });

  it("task gagal menahan task sesudahnya, kecuali antreannya sudah gugur", () => {
    const { tasks } = antrean("a", [[3, 0], [4, 5, "gagal"], [5, 9, "menunggu"]]);
    expect(penahanKirim(tasks)).toBe(4);
    expect(penahanKirim([...tasks, taskUji(99, jam(10), "menunggu")])).toBeNull();
    expect(penahanKirim(tasks.slice(0, 2))).toBeNull();
  });

  it("terlambat dihitung sejak task bisa dikirim, bukan sejak kejadiannya", () => {
    const task = { ...taskUji(3, jam(0), "menunggu"), antreAt: jam(30) };
    expect(terlambatKirim(task, Date.parse(jam(45)))).toBe(false);
    expect(terlambatKirim(task, Date.parse(jam(46)))).toBe(true);
    expect(terlambatKirim({ ...task, kirim: "tertahan" }, Date.parse(jam(90)))).toBe(false);
  });

  it("koreksi waktu yang tidak diterima perlu dikirim ulang walau task-nya pernah diterima", () => {
    const ditolak = taskUji(3, jam(0), "terkirim", "Koreksi waktu tidak diterima");
    expect([keadaanTask(ditolak), perluKirimUlang(ditolak), keadaanKirim([ditolak])]).toEqual([
      "koreksiDitolak",
      true,
      "gagal",
    ]);
    expect(perluKirimUlang(taskUji(3, jam(0), "terkirim"))).toBe(false);
    expect(ringkasMonitor([antreanUji({ id: "a", createdAt: jam(0), tasks: [ditolak] })])).toMatchObject({
      diterima: 1,
      perluUlang: 1,
      kepatuhan: 100,
    });
  });
});

describe("daftar dan ringkasan", () => {
  it("gagal di atas, lalu antre, tertahan, lengkap; yang terbaru lebih dulu", () => {
    const daftar = [
      antrean("lama", [[3, 0]], { createdAt: jam(1) }),
      antrean("baru", [[3, 0]], { createdAt: jam(2) }),
      antrean("tertahan", [[3, 0, "tertahan"]]),
      antrean("antre", [[3, 0, "menunggu"]]),
      antrean("gagal", [[3, 0, "gagal"]]),
    ];
    expect(urutkanMonitor(daftar).map((a) => a.id)).toEqual(["gagal", "antre", "tertahan", "baru", "lama"]);
  });

  it("kepatuhan dibulatkan ke bawah dan mengabaikan yang memang tidak dikirim", () => {
    const terkirim = Array.from({ length: 299 }, (_, i) => antrean(`t${i}`, [[3, 0]]));
    const { kepatuhan, wajib } = ringkasMonitor([
      ...terkirim,
      antrean("gagal", [[3, 0, "gagal"]]),
      antrean("lain", [[3, 0, "dilewati"], [4, 0, "tertahan"]]),
    ]);
    expect([kepatuhan, wajib]).toEqual([99, 300]);
    expect(ringkasMonitor([antrean("a", [[3, 0, "dilewati"]])]).kepatuhan).toBeNull();
  });

  it("task 99 hanya ada bila terjadi", () => {
    expect(urutanTask("Lama", [{ taskid: 3 }])).toEqual([3, 4, 5, 6, 7]);
    expect(urutanTask("Lama", [{ taskid: 99 }])).toEqual([3, 4, 5, 6, 7, 99]);
  });
});

describe("lama tahap", () => {
  const daftar = [
    antrean("a", [[3, 0], [4, 20]]),
    antrean("b", [[3, 0], [4, 70]]),
    antrean("c", [[1, 0], [2, 10], [3, 15], [4, 60]], { jenisPasien: "Baru" }),
  ];

  it("median tiap tahap; tahap tanpa data kosong", () => {
    const tahap = Object.fromEntries(lamaTahap(daftar).map((t) => [t.key, [t.median, t.n]]));
    expect(tahap["tunggu-poli"]).toEqual([45 * 60_000, 3]);
    expect(tahap["layan-farmasi"]).toEqual([null, 0]);
  });

  it("tunggu sampai poli dihitung dari task pertama jenis pasiennya", () => {
    expect(tungguSampaiPoli(daftar)).toEqual({ n: 3, tepat: 2 });
  });
});
