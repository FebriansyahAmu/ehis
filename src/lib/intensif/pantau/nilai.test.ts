import { describe, expect, it } from "vitest";
import { fio2Kanul } from "@/lib/vital/oksigen";
import { pantauKosong, type IsiPantau, type JawabanCam } from "./isi";
import { galatAngkaPantau, galatPantau, galatUmur, hasilCam, pantauTerisi, pupilJanggal } from "./nilai";

const cam = (berubah: boolean, perhatian: boolean | null = null, pikiran: boolean | null = null): JawabanCam => ({ berubah, perhatian, pikiran });
const isi = (perubahan: Partial<IsiPantau>): IsiPantau => ({ ...pantauKosong(), ...perubahan });

describe("CAM-ICU", () => {
  it.each([
    ["tidak ada perubahan mendadak", 0, cam(false), "Negatif"],
    ["perhatian baik", 0, cam(true, false), "Negatif"],
    ["kurang perhatian dan RASS bukan nol", -1, cam(true, true), "Positif"],
    ["pikiran kacau", 0, cam(true, true, true), "Positif"],
    ["pikiran teratur", 0, cam(true, true, false), "Negatif"],
    ["langkah belum lengkap", 0, cam(true, true), null],
    ["sedasi dalam", -4, cam(true, true, true), null],
    ["RASS belum diisi", null, cam(false), null],
  ])("%s", (_, rass, jawaban, hasil) => expect(hasilCam(rass, jawaban)).toBe(hasil));
});

describe("isi lembar pantau", () => {
  it("menolak penilaian yang tidak lengkap", () => {
    expect(galatPantau(pantauKosong())).toEqual({});
    expect(Object.keys(galatPantau(isi({ rass: 0, cam: cam(true) })))).toEqual(["cam"]);
    expect(Object.keys(galatPantau(isi({ rass: -5, cam: cam(false) })))).toEqual(["cam"]);
    expect(Object.keys(galatPantau(isi({ rass: 0, tidakDinilai: { rass: "Pelumpuh_Otot" } })))).toEqual(["rass"]);
    expect(Object.keys(galatPantau(isi({ pupilKiri: { ukuran: 3, reaksi: "Tidak_Dinilai" } })))).toEqual(["pupilKiri"]);
    expect(galatPantau(isi({ pupilKiri: { ukuran: null, reaksi: "Tidak_Dinilai" } }))).toEqual({});
  });

  it("skala dewasa tidak dipakai untuk anak, tetapi dipakai bila umurnya belum diketahui", () => {
    const terisi = isi({ rass: 0, cpot: { wajah: 0, gerakan: 0, otot: 0, ventilasi: 0 } });
    expect(Object.keys(galatUmur(terisi, "anak"))).toEqual(["rass", "cpot"]);
    expect(galatUmur(terisi, null)).toEqual({});
  });

  it("batas angka, termasuk CVP di bawah nol", () => {
    expect(galatAngkaPantau("cvp", -3)).toBeNull();
    expect(galatAngkaPantau("fio2", 18)).toBe("FiO₂ 21 sampai 100");
    expect(galatAngkaPantau("etco2", 35.5)).toBe("EtCO₂ harus bilangan bulat");
    expect(galatAngkaPantau("ventFrekuensi", 10.3)).toBeNull();
    expect(galatAngkaPantau("ventFrekuensi", 10.35)).toBe("Frekuensi paling banyak satu angka di belakang koma");
    expect(galatAngkaPantau("ventAmplitudo", 28.5)).toBe("Amplitudo harus bilangan bulat");
  });

  it("lembar yang kosong dikenali", () => {
    expect(pantauTerisi(pantauKosong())).toBe(false);
    expect(pantauTerisi(isi({ cvp: 0 }))).toBe(true);
    expect(pantauTerisi(isi({ tidakDinilai: { rass: "Pelumpuh_Otot" } }))).toBe(true);
  });
});

describe("pupil dan oksigen", () => {
  it("menandai pupil yang tidak bereaksi atau tidak sama besar", () => {
    const pupil = (ukuran: number | null, reaksi: "Cepat" | "Tidak_Ada" = "Cepat") => ({ ukuran, reaksi });
    expect(pupilJanggal(pupil(3), pupil(4))).toBeNull();
    expect(pupilJanggal(pupil(3), pupil(5))).toBe("Tidak sama besar");
    expect(pupilJanggal(pupil(3), pupil(3, "Tidak_Ada"))).toBe("Tidak bereaksi");
    expect(pupilJanggal(pupil(3), null)).toBeNull();
  });

  it("perkiraan FiO2 dari aliran kanul nasal", () => {
    expect([1, 3, 6].map(fio2Kanul)).toEqual([24, 32, 44]);
  });
});
