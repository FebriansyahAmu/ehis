import { describe, expect, it } from "vitest";
import { ATURAN_BAWAAN } from "@/lib/shift/jamShift";
import { buatJadwalMar, jadwalObat, kunciDosis } from "./jadwalMar";

const {
  dinasCatatan, dinasPada, dosisBerakhir, galatPemberian, halanganCatat, jamShift, jamWajib, peringatanWaktu, perluSumber, rentangShift, sebelumResep,
  sesudahBerakhir, waktuNyata,
} = buatJadwalMar(ATURAN_BAWAAN);

const MALAM = { tanggal: "2026-12-26", shift: "Malam" } as const;
const PAGI = { tanggal: "2026-12-26", shift: "Pagi" } as const;
const obat = (signa: string, dipesan = "2026-12-20T09:00") => ({ signa, dipesan });

describe("tanggal dinas", () => {
  it("dini hari milik shift malam yang mulai kemarin", () => {
    expect(dinasPada("2026-12-27T02:00")).toEqual(MALAM);
    expect(dinasPada("2026-12-27T06:59")).toEqual(MALAM);
    expect(dinasPada("2026-12-26T23:30")).toEqual(MALAM);
    expect(dinasPada("2027-01-01T00:10")).toEqual({ tanggal: "2026-12-31", shift: "Malam" });
  });

  it("pagi dan siang memakai tanggal hari itu", () => {
    expect(dinasPada("2026-12-26T07:00")).toEqual(PAGI);
    expect(dinasPada("2026-12-26T15:00")).toEqual({ tanggal: "2026-12-26", shift: "Siang" });
    expect(dinasPada("2026-12-26T21:59")).toEqual({ tanggal: "2026-12-26", shift: "Siang" });
  });

  it("jam sesudah tengah malam jatuh di tanggal berikutnya", () => {
    expect(waktuNyata(MALAM, "22:00")).toBe("2026-12-26T22:00");
    expect(waktuNyata(MALAM, "21:45")).toBe("2026-12-26T21:45");
    expect(waktuNyata(MALAM, "02:00")).toBe("2026-12-27T02:00");
    expect(waktuNyata({ tanggal: "2026-12-26", shift: "Siang" }, "00:30")).toBe("2026-12-27T00:30");
    expect(waktuNyata(PAGI, "06:30")).toBe("2026-12-26T06:30");
    expect(rentangShift(MALAM)).toEqual({ mulai: "2026-12-26T22:00", akhir: "2026-12-27T07:00" });
  });
});

describe("jadwal obat", () => {
  it("membaca aturan pakai dengan atau tanpa spasi", () => {
    for (const signa of ["3×1", "3 × 1", "3x1", "3 X 1", "3 dd 1", "3×2"]) {
      expect(jadwalObat(signa)).toEqual({ jenis: "terjadwal", jam: ["08:00", "16:00", "22:00"] });
    }
  });

  it("aturan tanpa jam tetap tidak ditebak menjadi sekali sehari", () => {
    expect(jadwalObat("PRN").jenis).toBe("prn");
    expect(jadwalObat("3×1 k/p").jenis).toBe("prn");
    expect(jadwalObat("Jika perlu").jenis).toBe("prn");
    expect(jadwalObat("Titrasi").jenis).toBe("tanpaJam");
    expect(jadwalObat("tiap 8 jam").jenis).toBe("tanpaJam");
    expect(jadwalObat("8×1").jenis).toBe("tanpaJam");
  });

  it("jam shift malam urut menurut waktu sebenarnya", () => {
    expect(jamShift("4×1", "Malam")).toEqual(["00:00", "06:00"]);
    expect(jamShift("5×1", "Malam")).toEqual(["22:00", "06:00"]);
    expect(jamShift("6×1", "Pagi")).toEqual(["08:00", "12:00"]);
    expect(jamShift("2×1", "Malam")).toEqual([]);
  });

  it("setiap dosis punya kunci sendiri", () => {
    const dosis = (jadwal: string, tanggal = "2026-12-26") => kunciDosis({ resepItemId: "a", tanggal, shift: "Malam", jadwal });
    expect(new Set([dosis("22:00"), dosis("06:00"), dosis("06:00", "2026-12-25")]).size).toBe(3);
  });

  it("dosis yang sudah tercatat tetap dikenali sesudah jam shift diubah", () => {
    const lama = { resepItemId: "a", ...PAGI, jadwal: "14:00" };
    const siangLebihAwal = buatJadwalMar({ Pagi: "07:00", Siang: "14:00", Malam: "21:00" });
    const siang = { tanggal: "2026-12-26", shift: "Siang" } as const;
    expect(siangLebihAwal.jamWajib(obat("5×1"), siang)).toEqual(["14:00", "18:00"]);
    expect(kunciDosis({ resepItemId: "a", ...siang, jadwal: "14:00" })).toBe(kunciDosis(lama));
    expect(siangLebihAwal.dinasCatatan(lama, "5×1")).toEqual(siang);
    expect(siangLebihAwal.dinasCatatan(lama, "PRN")).toEqual(PAGI);
    expect(dinasCatatan(lama, "5×1")).toEqual(PAGI);
  });

  it("jam di shift malam yang dulu mulai lebih awal tidak berpindah hari", () => {
    expect(waktuNyata(MALAM, "18:00")).toBe("2026-12-26T18:00");
    expect(waktuNyata(MALAM, "11:00")).toBe("2026-12-27T11:00");
  });
});

describe("batas pencatatan", () => {
  const beri = { ...PAGI, jadwal: "08:00", status: "Diberikan", waktuPemberian: "08:10" };

  it("shift yang belum mulai tidak bisa dicatat", () => {
    expect(halanganCatat(MALAM, "2026-12-26T09:00")).toBe("Shift Malam belum mulai");
    expect(halanganCatat(MALAM, "2026-12-26T20:00")).toBeNull();
  });

  it("susulan diterima sampai 24 jam sesudah shift berakhir", () => {
    expect(halanganCatat(MALAM, "2026-12-27T07:10")).toBeNull();
    expect(halanganCatat(MALAM, "2026-12-28T07:00")).toBeNull();
    expect(halanganCatat(MALAM, "2026-12-28T07:01")).toContain("24 jam");
  });

  it("jam pemberian wajib dan harus sudah lewat", () => {
    expect(galatPemberian(beri, obat("3×1"), "2026-12-26T08:12")).toBeNull();
    expect(galatPemberian(beri, obat("3×1"), "2026-12-26T08:06")).toBeNull();
    expect(galatPemberian(beri, obat("3×1"), "2026-12-26T08:04")).toBe("Jam pemberian belum lewat");
    expect(galatPemberian({ ...beri, waktuPemberian: undefined }, obat("3×1"), "2026-12-26T08:12")).toBe("Isi jam pemberian");
    expect(galatPemberian({ ...beri, status: "Ditunda", waktuPemberian: undefined }, obat("3×1"), "2026-12-26T08:12")).toBeNull();
  });

  it("jam yang terlalu jauh dari shift ditolak, yang sedikit di luar diberi peringatan", () => {
    const siang = { tanggal: "2026-12-26", shift: "Siang", jadwal: "16:00", status: "Diberikan" } as const;
    expect(galatPemberian({ ...siang, waktuPemberian: "04:10" }, obat("3×1"), "2026-12-27T09:00")).toBe("Jam ini terlalu jauh dari shift Siang");
    expect(galatPemberian({ ...siang, waktuPemberian: "10:00" }, obat("3×1"), "2026-12-27T09:00")).toBe("Jam ini terlalu jauh dari shift Siang");
    expect(galatPemberian({ ...siang, waktuPemberian: "00:30" }, obat("3×1"), "2026-12-27T09:00")).toBeNull();
    expect(peringatanWaktu(siang, "00:30", obat("3×1"))).toBe("di luar jam shift Siang");
    expect(peringatanWaktu(siang, "16:10", obat("3×1"))).toBeNull();
    expect(peringatanWaktu(siang, "16:10", obat("3×1", "2026-12-26T17:00"))).toBe("sebelum resepnya dibuat");
  });

  it("dosis sebelum resep dibuat tidak ditagih, dan shift sebelumnya tidak bisa dicatat", () => {
    const baru = obat("6×1", "2026-12-26T10:00");
    expect(jamWajib(baru, PAGI)).toEqual(["12:00"]);
    expect(jamWajib(obat("6×1"), PAGI)).toEqual(["08:00", "12:00"]);
    expect(sebelumResep(baru, PAGI)).toBe(false);
    expect(sebelumResep(baru, { tanggal: "2026-12-25", shift: "Malam" })).toBe(true);
    expect(galatPemberian(beri, obat("3×1", "2026-12-26T15:00"), "2026-12-26T16:00")).toContain("baru diresepkan");
  });

  it("jadwal harus sesuai aturan pakai, kecuali obat tanpa jam tetap", () => {
    expect(galatPemberian({ ...beri, jadwal: "09:00" }, obat("3×1"), "2026-12-26T09:12")).toContain("aturan pakai");
    expect(galatPemberian({ ...beri, jadwal: "09:00" }, obat("PRN"), "2026-12-26T09:12")).toBeNull();
  });
});

describe("obat yang berakhir", () => {
  const berakhir = (pada: string) => ({ signa: "6×1", dipesan: "2026-12-20T09:00", akhir: { pada } });
  const beri = (waktuPemberian: string) => ({ ...PAGI, jadwal: "12:00", status: "Diberikan", waktuPemberian });

  it("dosis sesudah dihentikan tidak ditagih lagi", () => {
    const obat = berakhir("2026-12-26T10:00");
    expect(jamWajib(obat, PAGI)).toEqual(["08:00"]);
    expect(dosisBerakhir(obat, PAGI, "08:00")).toBe(false);
    expect(dosisBerakhir(obat, PAGI, "12:00")).toBe(true);
  });

  it("obatnya hilang dari shift yang mulai sesudah dihentikan", () => {
    const obat = berakhir("2026-12-26T10:00");
    expect(sesudahBerakhir(obat, PAGI)).toBe(false);
    expect(sesudahBerakhir(obat, { tanggal: "2026-12-26", shift: "Siang" })).toBe(true);
    expect(sesudahBerakhir(berakhir("2026-12-26T15:00"), { tanggal: "2026-12-26", shift: "Siang" })).toBe(true);
  });

  it("pemberian yang terjadi sebelum dihentikan masih bisa disusulkan", () => {
    const obat = berakhir("2026-12-26T12:10");
    expect(galatPemberian(beri("12:05"), obat, "2026-12-26T12:30")).toBeNull();
    expect(galatPemberian(beri("12:10"), obat, "2026-12-26T12:30")).toBeNull();
    expect(peringatanWaktu(PAGI, "12:05", obat)).toBeNull();
  });

  it("pemberian yang terlanjur terjadi sesudahnya tetap tercatat, asal kejadiannya ditulis", () => {
    const obat = berakhir("2026-12-26T12:10");
    expect(galatPemberian(beri("12:20"), obat, "2026-12-26T12:30")).toContain("tulis kejadiannya");
    expect(galatPemberian({ ...beri("12:20"), catatan: " " }, obat, "2026-12-26T12:30")).toContain("tulis kejadiannya");
    expect(galatPemberian({ ...beri("12:20"), catatan: "Belum tahu dihentikan, dr. Sari dikabari" }, obat, "2026-12-26T12:30")).toBeNull();
    expect(peringatanWaktu(PAGI, "12:20", obat)).toBe("sesudah obatnya berakhir");
  });

  it("dosis yang tidak lagi berlaku tidak dicatat ditunda atau ditolak", () => {
    const ditunda = { ...PAGI, jadwal: "12:00", status: "Ditunda" };
    expect(galatPemberian(ditunda, berakhir("2026-12-26T10:00"), "2026-12-26T12:30")).toContain("tidak perlu dicatat");
    expect(galatPemberian({ ...ditunda, jadwal: "08:00" }, berakhir("2026-12-26T10:00"), "2026-12-26T12:30")).toBeNull();
    expect(galatPemberian({ ...ditunda, menggantikan: "m-1" }, berakhir("2026-12-26T10:00"), "2026-12-26T12:30")).toBeNull();
  });
});

describe("asal obat", () => {
  it("ditanyakan selama Farmasi belum menyerahkan obatnya pada jam itu", () => {
    const obat = { signa: "3×1", dipesan: "2026-12-26T06:00" };
    expect(perluSumber(obat, PAGI, "08:00")).toBe(true);
    expect(perluSumber({ ...obat, diserahkan: "2026-12-26T09:00" }, PAGI, "08:00")).toBe(true);
    expect(perluSumber({ ...obat, diserahkan: "2026-12-26T09:00" }, PAGI, "09:00")).toBe(false);
  });
});
