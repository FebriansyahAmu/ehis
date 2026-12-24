import { describe, expect, it } from "vitest";
import type { JenisPasien, StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { bisaLangkah, langkahkan, type AksiAntrean, type KeadaanAntrean } from "./alur";

const MULAI = new Date("2026-12-23T01:00:00.000Z");

function jalankan(jenisPasien: JenisPasien, aksi: AksiAntrean[]) {
  let keadaan: KeadaanAntrean = { status: "Booked", jenisPasien, panggilanKe: 0, tasks: [] };
  aksi.forEach((a, i) => {
    const hasil = langkahkan(keadaan, a, new Date(MULAI.getTime() + i * 60_000));
    if (!hasil) throw new Error(`${a} ditolak dari ${keadaan.status}`);
    keadaan = {
      ...keadaan,
      status: hasil.status,
      panggilanKe: hasil.panggilanKe,
      tasks: [...keadaan.tasks, ...hasil.tasks],
    };
  });
  return keadaan;
}

const taskid = (k: KeadaanAntrean) => k.tasks.map((t) => t.taskid);
const DI: (status: StatusAntrean) => KeadaanAntrean = (status) => ({
  status,
  jenisPasien: "Lama",
  panggilanKe: 1,
  tasks: [],
});

describe("langkahkan", () => {
  it("pasien baru sampai farmasi menghasilkan task 1–7", () => {
    const akhir = jalankan("Baru", [
      "hadirAdmisi",
      "panggilAdmisi",
      "layaniAdmisi",
      "daftarPoli",
      "panggilPoli",
      "layaniPoli",
      "keFarmasi",
      "layaniFarmasi",
      "panggilFarmasi",
      "selesaiFarmasi",
    ]);
    expect(akhir.status).toBe("Selesai");
    expect(taskid(akhir)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("pasien lama tidak mengirim task 1 dan 2 walau lewat loket", () => {
    const akhir = jalankan("Lama", [
      "hadirAdmisi",
      "panggilAdmisi",
      "layaniAdmisi",
      "daftarPoli",
      "panggilPoli",
      "layaniPoli",
      "selesaiPoli",
    ]);
    expect(taskid(akhir)).toEqual([3, 4, 5]);
  });

  it("panggil ulang menaikkan hitungan tanpa membuat task kedua", () => {
    const akhir = jalankan("Lama", ["daftarPoli", "panggilPoli", "panggilPoli", "panggilPoli"]);
    expect(akhir.panggilanKe).toBe(3);
    expect(taskid(akhir)).toEqual([3, 4]);
  });

  it("pasien yang dilewati kembali siap dipanggil tanpa task baru, dan panggilannya dihitung dari satu", () => {
    const dipanggil: AksiAntrean[] = ["daftarPoli", "layaniPoli", "keFarmasi", "layaniFarmasi", "panggilFarmasi", "panggilFarmasi"];
    const dilewati = jalankan("Lama", [...dipanggil, "lewatiFarmasi"]);
    expect(dilewati.status).toBe("DilayaniFarmasi");
    expect(taskid(dilewati)).toEqual([3, 4, 5, 6]);
    expect(jalankan("Lama", [...dipanggil, "lewatiFarmasi", "panggilFarmasi"]).panggilanKe).toBe(1);
  });

  it("dipanggil sebelum resepnya ditelaah tidak melaporkan obat disiapkan ke BPJS", () => {
    const lebihAwal: AksiAntrean[] = ["daftarPoli", "layaniPoli", "keFarmasi", "panggilFarmasi"];
    expect(jalankan("Lama", lebihAwal)).toMatchObject({ status: "DipanggilFarmasi", panggilanKe: 1 });
    const dilewati = jalankan("Lama", [...lebihAwal, "lewatiTelaah"]);
    expect(dilewati.status).toBe("MenungguFarmasi");
    expect(taskid(dilewati)).toEqual([3, 4, 5]);
  });

  it("sisa resep yang belum ditelaah mengembalikan pasien ke menunggu telaah tanpa task baru", () => {
    const sisa = jalankan("Lama", ["daftarPoli", "layaniPoli", "keFarmasi", "layaniFarmasi", "panggilFarmasi", "tungguTelaah"]);
    expect(sisa.status).toBe("MenungguFarmasi");
    expect(taskid(sisa)).toEqual([3, 4, 5, 6]);
  });

  it("dipanggil di tahap berikutnya memulai hitungan dari satu", () => {
    const akhir = jalankan("Lama", ["hadirAdmisi", "panggilAdmisi", "panggilAdmisi", "daftarPoli", "panggilPoli"]);
    expect(akhir.panggilanKe).toBe(1);
  });

  it("dilayani tanpa dipanggil tetap mencatat task 4", () => {
    expect(taskid(jalankan("Lama", ["daftarPoli", "layaniPoli"]))).toEqual([3, 4]);
  });

  it("menutup farmasi tanpa resep tidak membuat task 7", () => {
    const akhir = jalankan("Lama", ["daftarPoli", "layaniPoli", "keFarmasi", "tutupFarmasi"]);
    expect(akhir.status).toBe("Selesai");
    expect(taskid(akhir)).toEqual([3, 4, 5]);
  });

  it("memanggil di farmasi tidak menambah task, dan farmasi baru dibuka sesudah pemeriksaan", () => {
    const akhir = jalankan("Lama", [
      "daftarPoli",
      "layaniPoli",
      "keFarmasi",
      "layaniFarmasi",
      "panggilFarmasi",
      "panggilFarmasi",
    ]);
    expect(akhir).toMatchObject({ status: "DipanggilFarmasi", panggilanKe: 2 });
    expect(taskid(akhir)).toEqual([3, 4, 5, 6]);
    expect(bisaLangkah("DilayaniPoli", "keFarmasi")).toBe(true);
    expect(bisaLangkah("MenungguPoli", "keFarmasi")).toBe(false);
  });

  it("waktu task selalu sesudah task sebelumnya", () => {
    const nanti = new Date(MULAI.getTime() + 60_000);
    const hasil = langkahkan({ ...DI("MenungguPoli"), tasks: [{ taskid: 3, waktu: nanti }] }, "panggilPoli", MULAI);
    expect(hasil?.tasks).toEqual([{ taskid: 4, waktu: new Date(nanti.getTime() + 1) }]);
  });

  it("pasien baru yang didaftarkan tanpa Layani tetap mencatat task 2 sebelum task 3", () => {
    const akhir = jalankan("Baru", ["hadirAdmisi", "panggilAdmisi", "daftarPoli"]);
    expect(taskid(akhir)).toEqual([1, 2, 3]);
    const waktu = akhir.tasks.map((t) => t.waktu.getTime());
    expect(waktu[0]).toBeLessThan(waktu[1]);
    expect(waktu[1]).toBeLessThan(waktu[2]);
  });

  it("resep yang diserahkan tanpa telaah tetap mencatat task 6 sebelum task 7", () => {
    expect(taskid(jalankan("Lama", ["daftarPoli", "layaniPoli", "keFarmasi", "selesaiFarmasi"]))).toEqual([3, 4, 5, 6, 7]);
  });

  it("batal hanya menambah task 99", () => {
    expect(taskid(jalankan("Lama", ["daftarPoli", "batal"]))).toEqual([3, 99]);
  });

  it("dibuka lagi sesudah selesai tidak mengulang task dan bisa lanjut ke farmasi", () => {
    const akhir = jalankan("Lama", ["daftarPoli", "layaniPoli", "selesaiPoli", "bukaLagi", "keFarmasi", "layaniFarmasi"]);
    expect(akhir.status).toBe("DilayaniFarmasi");
    expect(taskid(akhir)).toEqual([3, 4, 5, 6]);
  });

  it.each<AksiAntrean[][]>([
    [["daftarPoli", "layaniPoli", "keFarmasi", "bukaLagi", "batal"]],
    [["daftarPoli", "layaniPoli", "keFarmasi", "batal"]],
  ])("kunjungan yang batal di tahap farmasi ikut membatalkan antreannya: %j", (aksi) => {
    const akhir = jalankan("Lama", aksi);
    expect(akhir.status).toBe("Batal");
    expect(taskid(akhir)).toEqual([3, 4, 5, 99]);
  });

  it.each<[StatusAntrean, AksiAntrean]>([
    ["Selesai", "batal"],
    ["Batal", "panggilPoli"],
    ["MenungguPoli", "tidakHadir"],
    ["MenungguPoli", "daftarPoli"],
    ["Booked", "panggilAdmisi"],
  ])("menolak aksi %s → %s", (status, aksi) => {
    expect(langkahkan(DI(status), aksi, MULAI)).toBeNull();
  });
});
