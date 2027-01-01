import { describe, expect, it } from "vitest";
import { ATURAN_BAWAAN } from "@/lib/shift/jamShift";
import { artiBalans, balansHari, dasarIwl, hariDinasKe, hitungIwl, iwlPada, ringkasPerHari, riwayatBalans, type SumberBalans } from "./balans";

const ukur = (tanggal: string, suhu: number | null, beratBadan: number | null = null) => ({ tanggal, suhu, beratBadan });
const entri = (tanggal: string, shift: "Pagi" | "Siang" | "Malam", tipe: "intake" | "output", volume: number) => ({ tanggal, shift, tipe, volume });

const sumber = (ganti: Partial<SumberBalans> = {}): SumberBalans => ({
  entri: [],
  pengukuran: [ukur("2026-12-25", 37, 72)],
  iwlManual: [],
  aturan: ATURAN_BAWAAN,
  masa: { mulai: "2026-12-24T07:00", akhir: null },
  kini: "2026-12-27T12:00",
  ...ganti,
});

describe("dasar IWL", () => {
  const riwayat = [ukur("2026-12-26", 38.5), ukur("2026-12-25", 36.8, 62), ukur("2026-12-24", 39), ukur("2026-12-23", 37, 60)];

  it("memakai berat dan suhu terakhir sampai hari itu", () => {
    expect(dasarIwl(riwayat, "2026-12-26")).toEqual({ beratBadan: 62, suhu: 38.5 });
    expect(dasarIwl(riwayat, "2026-12-24")).toEqual({ beratBadan: 60, suhu: 39 });
    expect(dasarIwl(riwayat, "2026-12-22")).toEqual({ beratBadan: 60, suhu: null });
  });

  it("diringkas menjadi satu baris per hari tanpa mengubah hasilnya", () => {
    const perJam = [ukur("2026-12-26", null), ukur("2026-12-26", 38.5), ukur("2026-12-26", 37, 61), ukur("2026-12-25", 36.8, 62)];
    expect(ringkasPerHari(perJam)).toEqual([ukur("2026-12-26", 38.5, 61), ukur("2026-12-25", 36.8, 62)]);
    for (const tanggal of ["2026-12-25", "2026-12-26"]) expect(dasarIwl(ringkasPerHari(perJam), tanggal)).toEqual(dasarIwl(perJam, tanggal));
  });

  it("melewati pengukuran tanpa suhu", () => {
    expect(dasarIwl([ukur("2026-12-26", null), ukur("2026-12-26", 38)], "2026-12-26").suhu).toBe(38);
  });

  it("naik 10% per derajat di atas 37 dan tidak turun di bawahnya", () => {
    expect(hitungIwl({ beratBadan: 60, suhu: 39 })).toBe(720);
    expect(hitungIwl({ beratBadan: 60, suhu: 36 })).toBe(600);
    expect(hitungIwl({ beratBadan: null, suhu: 38 })).toBeNull();
  });

  it("isian manual menang, dan yang sudah dikosongkan kembali ke hitungan", () => {
    const berat = [ukur("2026-12-25", 37, 60)];
    expect(iwlPada("2026-12-25", berat, [{ tanggal: "2026-12-25", volume: 900, pencatat: "A" }]).harian).toBe(900);
    expect(iwlPada("2026-12-25", berat, [{ tanggal: "2026-12-25", volume: null, pencatat: "A" }])).toMatchObject({ harian: 600, manual: null });
    expect(iwlPada("2026-12-26", berat, [{ tanggal: "2026-12-25", volume: 900, pencatat: "A" }]).harian).toBe(600);
  });
});

describe("balans per hari dinas", () => {
  it("hari yang sudah lewat memakai IWL penuh, dibagi menurut lama shift", () => {
    const hari = balansHari(sumber({ entri: [entri("2026-12-25", "Pagi", "intake", 1000), entri("2026-12-25", "Malam", "output", 400)] }), "2026-12-25");
    expect(hari.perShift.Pagi).toEqual({ masuk: 1000, keluar: 0, iwl: 240, selisih: 760 });
    expect(hari.perShift.Siang.iwl).toBe(210);
    expect(hari.perShift.Malam).toEqual({ masuk: 0, keluar: 400, iwl: 270, selisih: -670 });
    expect(hari).toMatchObject({ masuk: 1000, keluar: 400, iwl: 720, selisih: -120 });
  });

  it("hari yang berjalan hanya menghitung IWL sampai sekarang", () => {
    expect(balansHari(sumber(), "2026-12-27")).toMatchObject({ iwl: 150, selisih: -150 });
    expect(balansHari(sumber(), "2026-12-27").perShift.Malam.iwl).toBe(0);
  });

  it("dihitung sejak pasien diterima dan berhenti saat pulang", () => {
    const masa = { mulai: "2026-12-25T13:00", akhir: "2026-12-26T09:00" };
    expect(balansHari(sumber({ masa }), "2026-12-25").iwl).toBe(60 + 210 + 270);
    expect(balansHari(sumber({ masa }), "2026-12-26").iwl).toBe(60);
  });

  it("tanpa berat badan IWL belum diketahui, bukan nol", () => {
    expect(balansHari(sumber({ pengukuran: [], entri: [entri("2026-12-25", "Pagi", "intake", 500)] }), "2026-12-25")).toMatchObject({ iwl: null, selisih: 500 });
  });

  it("riwayat dan ringkasan memakai angka yang sama", () => {
    const s = sumber({ entri: [entri("2026-12-25", "Pagi", "intake", 100), entri("2026-12-26", "Siang", "output", 50)] });
    expect(riwayatBalans(s)[2]).toEqual(balansHari(s, "2026-12-25"));
  });

  it("hari tanpa catatan tetap muncul dan dikurangi IWL", () => {
    const riwayat = riwayatBalans(sumber({ entri: [entri("2026-12-24", "Pagi", "intake", 100), entri("2026-12-26", "Siang", "output", 50)] }));
    expect(riwayat.map((h) => [h.tanggal, h.tercatat])).toEqual([["2026-12-27", false], ["2026-12-26", true], ["2026-12-25", false], ["2026-12-24", true]]);
    expect(riwayat[2]).toMatchObject({ masuk: 0, keluar: 0, iwl: 720, selisih: -720 });
    expect(riwayatBalans(sumber({ masa: { mulai: "2026-12-24T07:00", akhir: "2026-12-25T10:00" }, entri: [entri("2026-12-24", "Pagi", "intake", 100)] })).map((h) => h.tanggal))
      .toEqual(["2026-12-25", "2026-12-24"]);
    expect(riwayatBalans(sumber())).toEqual([]);
  });

  it("hari rawat mengikuti tanggal dinas saat diterima", () => {
    expect(hariDinasKe(ATURAN_BAWAAN, { mulai: "2026-12-25T02:00", akhir: null }, "2026-12-24")).toBe(1);
    expect(hariDinasKe(ATURAN_BAWAAN, { mulai: "2026-12-25T02:00", akhir: null }, "2026-12-26")).toBe(3);
  });
});

it("arti selisih", () => {
  expect(artiBalans(200)).toEqual({ label: "Seimbang", nada: "seimbang", berat: false });
  expect(artiBalans(1001).label).toBe("Kelebihan berat");
  expect(artiBalans(-300).label).toBe("Kekurangan");
});
