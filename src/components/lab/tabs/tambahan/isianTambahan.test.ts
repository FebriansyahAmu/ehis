import { describe, expect, it } from "vitest";
import type { TesTambahanDTO } from "@/lib/schemas/lab/tambahan";
import { TAMBAHAN_KOSONG, bodyTambahan, medanSalah, periksaTambahan, tukarTes, type IsianTambahan } from "./isianTambahan";

const tes = (id: string, izin: TesTambahanDTO["putusan"]["izin"]): TesTambahanDTO => ({
  id, nama: id, kategori: "", waktuTunggu: null, harga: null, putusan: { izin, sebab: izin === "boleh" ? null : "sebab" },
});

const lengkap: IsianTambahan = { tes: ["ck"], dokter: { pegawaiId: "d1", nama: "dr. A" }, cara: "Telepon", alasan: "" };

describe("isian pemeriksaan tambahan", () => {
  it("memilih dan melepas pemeriksaan", () => {
    expect(tukarTes(["a"], "b")).toEqual(["a", "b"]);
    expect(tukarTes(["a", "b"], "a")).toEqual(["b"]);
  });

  it("menunjuk medan pertama yang belum diisi", () => {
    expect(medanSalah(periksaTambahan(TAMBAHAN_KOSONG, []))).toBe("tes");
    expect(medanSalah(periksaTambahan({ ...lengkap, dokter: null }, [tes("ck", "boleh")]))).toBe("dokter");
    expect(medanSalah(periksaTambahan(lengkap, [tes("ck", "boleh")]))).toBeUndefined();
  });

  it("mewajibkan alasan hanya bila ada pemeriksaan yang memintanya", () => {
    expect(medanSalah(periksaTambahan(lengkap, [tes("ck", "alasan")]))).toBe("alasan");
    expect(medanSalah(periksaTambahan({ ...lengkap, alasan: "Serum masih cukup" }, [tes("ck", "alasan")]))).toBeUndefined();
  });

  it("menyusun kiriman hanya bila dokter dan caranya terisi", () => {
    expect(bodyTambahan(TAMBAHAN_KOSONG)).toBeNull();
    expect(bodyTambahan(lengkap)).toEqual({ tes: ["ck"], dokterId: "d1", cara: "Telepon", alasan: "" });
  });
});
