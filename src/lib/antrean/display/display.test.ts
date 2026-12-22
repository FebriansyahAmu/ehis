import { describe, expect, it } from "vitest";
import type { Hari, JadwalDokter } from "@/lib/master/jadwalDokterStore";
import { bacaAturan, ATURAN_BAWAAN, rapikanPesan } from "./aturDisplayStore";
import { halamanJadwal, hariTampil, praktikPada, statusPraktik } from "./jadwalDisplay";
import { orientasi, susunKisi, teksDurasi } from "./susunan";

// 22 Des 2026 = Selasa.
const jam = (h: number, m = 0) => new Date(2026, 11, 22, h, m);

function dokter(kode: string, hari: Hari[], mulai: string, selesai: string, status: JadwalDokter["status"] = "Aktif"): JadwalDokter {
  return {
    dokterKode: kode, dokterNama: `dr. ${kode}`, poliKode: "UMU", poliNama: "Poli Umum", spesialis: "Umum", status, sumber: "HFIS",
    slots: hari.map((h) => ({ id: `${kode}-${h}`, hari: h, jamMulai: mulai, jamSelesai: selesai, kuotaJKN: 1, kuotaNonJKN: 1, menitPerPasien: 10 })),
  };
}

const JADWAL = [
  dokter("Pagi", ["Selasa"], "08:00", "12:00"),
  dokter("Siang", ["Selasa"], "13:00", "17:00"),
  dokter("Cuti", ["Selasa"], "08:00", "12:00", "Cuti"),
  dokter("Kamis", ["Kamis"], "08:00", "12:00"),
];

describe("jadwalDisplay", () => {
  it("status berganti tepat di jam mulai dan jam selesai", () => {
    expect(statusPraktik("08:00", "12:00", jam(7, 59))).toBe("akan");
    expect(statusPraktik("08:00", "12:00", jam(8))).toBe("berlangsung");
    expect(statusPraktik("08:00", "12:00", jam(12))).toBe("selesai");
  });

  it("yang sedang praktik di depan, yang selesai di belakang, dokter cuti tidak tampil", () => {
    expect(praktikPada(JADWAL, jam(14), jam(14)).map((b) => b.dokterNama)).toEqual(["dr. Siang", "dr. Pagi"]);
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
    expect(bacaAturan('{"bentuk":"bulat","jeda":99,"jadwal":false}')).toEqual({ ...ATURAN_BAWAAN, jadwal: false });
  });

  it("merapikan teks berjalan", () => {
    expect(rapikanPesan([" a   b ", "", "  "])).toEqual(["a b"]);
  });
});
