import { describe, expect, it } from "vitest";
import type { JadwalDisplayDTO } from "@/lib/schemas/antrean/display";
import { bacaAturan, ATURAN_BAWAAN, rapikanPesan } from "./aturDisplayStore";
import { halamanJadwal, hariTampil, jadwalPoli, praktikPada, statusPraktik } from "./jadwalDisplay";
import { orientasi, susunKisi, teksDurasi } from "./susunan";

const SELASA = 2;
const KAMIS = 4;
const jam = (h: number, m = 0) => new Date(2026, 11, 22, h, m);

const dokter = (nama: string, hari: number, jamMulai: string, jamSelesai: string): JadwalDisplayDTO => ({
  dokter: `dr. ${nama}`,
  poliId: "poli-umum",
  poli: "Poli Umum",
  poliKode: "UMU",
  slots: [{ id: `${nama}-${hari}`, hari, jamMulai, jamSelesai }],
});

const JADWAL = [
  dokter("Pagi", SELASA, "08:00", "12:00"),
  dokter("Siang", SELASA, "13:00", "17:00"),
  dokter("Kamis", KAMIS, "08:00", "12:00"),
];

describe("jadwalDisplay", () => {
  it("status berganti tepat di jam mulai dan jam selesai", () => {
    expect(statusPraktik("08:00", "12:00", jam(7, 59))).toBe("akan");
    expect(statusPraktik("08:00", "12:00", jam(8))).toBe("berlangsung");
    expect(statusPraktik("08:00", "12:00", jam(12))).toBe("selesai");
  });

  it("yang sedang praktik di depan, yang selesai di belakang", () => {
    expect(praktikPada(JADWAL, jam(14), jam(14)).map((b) => b.dokterNama)).toEqual(["dr. Siang", "dr. Pagi"]);
  });

  it("hari Minggu dibaca sebagai hari ke-7", () => {
    const minggu = new Date(2026, 11, 27, 9);
    expect(praktikPada([dokter("Minggu", 7, "08:00", "12:00")], minggu, minggu)).toHaveLength(1);
  });

  it("layar satu poli hanya memuat jadwal polinya, tanpa pilihan memuat semuanya", () => {
    const tanpaPoli = { ...dokter("Lain", SELASA, "08:00", "12:00"), poliId: null };
    const semua = [...JADWAL, tanpaPoli];
    expect(jadwalPoli(semua, ["poli-umum"])).toEqual(JADWAL);
    expect(jadwalPoli(semua, ["poli-gigi"])).toEqual([]);
    expect(jadwalPoli(semua, [])).toHaveLength(4);
  });

  it("melompati hari tanpa praktik saat mencari hari berikutnya", () => {
    const h = hariTampil(JADWAL, jam(9), true);
    expect(h.map((x) => x.label)).toEqual(["Hari ini", "Praktik berikutnya"]);
    expect(h[1].tanggal.getDate()).toBe(24);
    expect(h[1].baris[0].status).toBeNull();
  });

  it("hari berikutnya tetap muncul bila praktik hari ini sudah selesai semua", () => {
    expect(hariTampil(JADWAL, jam(9), false)).toHaveLength(1);
    expect(hariTampil(JADWAL, jam(18), false)).toHaveLength(2);
  });

  it("membagi halaman per hari, tidak mencampur dua hari", () => {
    const p = halamanJadwal(hariTampil(JADWAL, jam(9), true), 5);
    expect(p.map((x) => x.baris.length)).toEqual([2, 1]);
    expect(halamanJadwal([], 5)).toEqual([]);
  });
});

describe("susunan", () => {
  it("menentukan orientasi video", () => {
    expect(orientasi(1080, 1920)).toBe("potret");
    expect(orientasi(1920, 1080)).toBe("landscape");
    expect(orientasi(500, 500)).toBe("landscape");
  });

  it("menghitung kotak yang muat utuh, minimal satu", () => {
    const o = { kolomMin: 10, barisMin: 4, celah: 1 };
    expect(susunKisi(320, 90, 10, o)).toEqual({ kolom: 3, baris: 2 });
    expect(susunKisi(319, 89, 10, o)).toEqual({ kolom: 2, baris: 1 });
    expect(susunKisi(0, 0, 10, o)).toEqual({ kolom: 1, baris: 1 });
  });

  it("menulis durasi", () => {
    expect(teksDurasi(65.4)).toBe("1:05");
    expect(teksDurasi(Infinity)).toBe("");
  });
});

describe("aturDisplayStore", () => {
  it("memakai bawaan untuk isi yang rusak atau tak dikenal", () => {
    expect(bacaAturan("bukan json")).toEqual(ATURAN_BAWAAN);
    expect(bacaAturan(null)).toEqual(ATURAN_BAWAAN);
    expect(bacaAturan('{"tahap":"Kasir","bentuk":"bulat","jeda":99,"jadwal":false}')).toEqual({ ...ATURAN_BAWAAN, jadwal: false });
  });

  it("menyimpan tahap dan suara panggilan per layar", () => {
    expect(bacaAturan('{"tahap":"Farmasi","suaraPanggilan":false}')).toMatchObject({ tahap: "Farmasi", suaraPanggilan: false });
  });

  it.each(["poli", "pos"] as const)("menyimpan pilihan %s dan membuang isi yang bukan id", (kunci) => {
    const id = "0a1b2c3d-0000-4000-8000-000000000001";
    expect(bacaAturan(JSON.stringify({ [kunci]: [id, "JAN", 7] }))[kunci]).toEqual([id]);
    expect(bacaAturan(JSON.stringify({ [kunci]: "JAN" }))[kunci]).toEqual([]);
  });

  it("merapikan teks berjalan", () => {
    expect(rapikanPesan([" a   b ", "", "  "])).toEqual(["a b"]);
  });
});
