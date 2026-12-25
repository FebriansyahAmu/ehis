import { describe, expect, it } from "vitest";
import type { KontrasDTO } from "@/lib/schemas/rad/kontras";
import type { RadAkuisisiDTO } from "@/lib/schemas/rad/radAkuisisi";
import {
  DRAF_AKUISISI, DRAF_EKSPERTISE, DRAF_PEMBERIAN, DRAF_SKRINING, drafTertutup, isianPelaksanaan, isianPemberian, isianSkrining,
  pasangSkrining,
} from "./isianRad";

const kreatinin = { nilai: 1.1 } as KontrasDTO["kreatinin"];
const skrining = (isian: object) => ({ isian }) as KontrasDTO["skrining"];

describe("draf yang tidak bisa disimpan lagi", () => {
  it("menutup laporan dan akuisisi sesudah dirilis, kontras tetap terbuka", () => {
    expect(drafTertutup("Diterima")).toEqual([]);
    expect(drafTertutup("Selesai")).toEqual([DRAF_EKSPERTISE, DRAF_AKUISISI]);
  });

  it("menutup semua isian bila order dibatalkan", () => {
    expect(drafTertutup("Dibatalkan")).toEqual([DRAF_EKSPERTISE, DRAF_AKUISISI, DRAF_SKRINING, DRAF_PEMBERIAN]);
  });
});

describe("isian pelaksanaan", () => {
  it("petugas kosong berarti belum dipilih", () => {
    expect(isianPelaksanaan(null)).toMatchObject({ petugas: null, mulai: "", selesai: "", nilai: {} });
  });

  it("mengikuti catatan yang tersimpan", () => {
    const akuisisi = {
      radiografer: [{ pegawaiId: "p1", nama: "Rina" }],
      mulaiAt: null,
      selesaiAt: null,
      paramTeknis: { kv: 70.5 },
      dosis: null,
      proteksi: null,
    } as unknown as RadAkuisisiDTO;
    expect(isianPelaksanaan(akuisisi)).toMatchObject({ petugas: ["p1"], nilai: { kv: "70,5" } });
  });
});

describe("isian skrining kontras", () => {
  it("memakai golongan rencana dan kreatinin Lab bila belum pernah diskrining", () => {
    expect(isianSkrining({ skrining: null, kreatinin }, "Iodium")).toMatchObject({ golongan: "Iodium", pakaiLab: true, jawab: {} });
    expect(isianSkrining({ skrining: null, kreatinin: null }, null)).toMatchObject({ golongan: "", pakaiLab: false });
  });

  it("nilai ulang membawa jawaban lama tanpa keputusannya", () => {
    const lama = skrining({ golongan: "Gadolinium", asma: "tidak", kreatinin: 1.4, kreatininSumber: "luar", kreatininTanggal: "2026-12-01" });
    expect(isianSkrining({ skrining: lama, kreatinin }, "Iodium")).toMatchObject({
      golongan: "Gadolinium",
      jawab: { asma: "tidak" },
      pakaiLab: false,
      kreatinin: "1,4",
      kreatininTanggal: "2026-12-01",
      keputusan: "",
      alasan: "",
    });
  });
});

describe("hasil kreatinin keluar saat skrining sedang diisi", () => {
  const dasar = isianSkrining({ skrining: null, kreatinin: null }, "Iodium");
  const terbaru = isianSkrining({ skrining: null, kreatinin }, "Iodium");

  it("dipakai bila petugas belum mengisi nilai sendiri", () => {
    const isian = { ...dasar, jawab: { asma: "tidak" } };
    expect(pasangSkrining({ dasar, isian }, terbaru)).toMatchObject({ pakaiLab: true, jawab: { asma: "tidak" } });
  });

  it("tidak menggantikan nilai yang sudah diketik", () => {
    const isian = { ...dasar, kreatinin: "1,2" };
    expect(pasangSkrining({ dasar, isian }, terbaru)).toMatchObject({ pakaiLab: false, kreatinin: "1,2" });
  });
});

describe("isian pemberian kontras", () => {
  it("mengisi dosis dan jalur bawaan, waktunya mengikuti jam sampai diubah petugas", () => {
    expect(isianPemberian(90, "IV")).toMatchObject({ zat: "", dosis: "90", rute: "IV", waktu: null });
    expect(isianPemberian(null, "").dosis).toBe("");
  });
});
