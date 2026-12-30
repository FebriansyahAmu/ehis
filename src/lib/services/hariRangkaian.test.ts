import { describe, expect, it } from "vitest";
import { alokasiHari, hariRawatRangkaian, segmenEpisode, type HariRawat, type MutasiKelas, type RangkaianRawat } from "./segmenRawat";

const TZ = "Asia/Makassar";
const t = (s: string) => new Date(`${s}+08:00`);
const pindah = (at: string, dari: string | null, ke: string | null): MutasiKelas => ({ selesaiAt: t(at), dariKelas: dari, keKelas: ke });
const igd = (mulai: string, selesai: string | null = null) => ({ id: "igd", waktuKunjungan: t(mulai), selesaiAt: selesai ? t(selesai) : null, kelas: null });
const inap = (mulai: string, selesai: string | null, kelas = "Kelas_2") => ({ id: "ri", waktuKunjungan: t(mulai), selesaiAt: selesai ? t(selesai) : null, kelas });
const ringkas = (hari: HariRawat[] = []) => hari.map((h) => `${h.tanggal.slice(8)} ${h.kelas}`);

function hitung(rangkaian: RangkaianRawat, mutasi: Record<string, MutasiKelas[]>, kini = "2026-12-10T12:00") {
  const hasil = hariRawatRangkaian(rangkaian, new Map(Object.entries(mutasi)), t(kini), TZ);
  return { igd: ringkas(hasil.get("igd")), ri: ringkas(hasil.get("ri")) };
}

describe("hari kamar IGD dan rawat inap", () => {
  it("dua malam di ICU sebelum admisi ditagih di IGD, sesudahnya di rawat inap", () => {
    const hasil = hitung(
      { igd: igd("2026-12-01T20:00", "2026-12-03T10:00"), rawatInap: inap("2026-12-03T09:00", "2026-12-05T11:00") },
      { igd: [pindah("2026-12-01T22:00", null, "ICU")] },
    );
    expect(hasil).toEqual({ igd: ["01 ICU", "02 ICU"], ri: ["03 Kelas_2", "04 Kelas_2"] });
  });

  it("jumlah hari ICU sama dengan episode klaim", () => {
    const anggota = [igd("2026-12-01T20:00", "2026-12-03T10:00"), inap("2026-12-03T09:00", "2026-12-05T11:00")];
    const mutasi = new Map([["igd", [pindah("2026-12-01T22:00", null, "ICU")]], ["ri", [pindah("2026-12-04T08:00", "ICU", "Kelas_2")]]]);
    const klaim = alokasiHari(segmenEpisode(anggota, mutasi, anggota[1].selesaiAt), TZ).filter((h) => h.kelas === "ICU");
    const tagihan = [...hariRawatRangkaian({ igd: anggota[0], rawatInap: anggota[1] }, mutasi, t("2026-12-10T12:00"), TZ).values()].flat();
    expect(tagihan.filter((h) => h.kelas === "ICU").map((h) => h.tanggal).sort()).toEqual(klaim.map((h) => h.tanggal));
  });

  it("masuk ICU dan diadmisi di hari yang sama hanya satu hari ICU, di rawat inap", () => {
    const hasil = hitung(
      { igd: igd("2026-12-01T08:00", "2026-12-01T14:00"), rawatInap: inap("2026-12-01T13:00", "2026-12-02T10:00", "ICU") },
      { igd: [pindah("2026-12-01T10:00", null, "ICU")] },
    );
    expect(hasil).toEqual({ igd: [], ri: ["01 ICU"] });
  });

  it("singgah di ICU beberapa jam lalu ke bangsal tetap satu hari ICU, tanpa menambah hari", () => {
    const hasil = hitung(
      { igd: igd("2026-12-01T08:00", "2026-12-01T16:00"), rawatInap: inap("2026-12-01T15:00", "2026-12-04T10:00") },
      { igd: [pindah("2026-12-01T10:00", null, "ICU")] },
    );
    expect(hasil).toEqual({ igd: [], ri: ["01 ICU", "02 Kelas_2", "03 Kelas_2"] });
  });

  it("selama menunggu admisi hanya malam yang sudah lewat, supaya tagihan IGD tidak dobel", () => {
    const mutasi = { igd: [pindah("2026-12-01T10:00", null, "ICU")] };
    expect(hitung({ igd: igd("2026-12-01T08:00"), menungguAdmisi: true }, mutasi, "2026-12-01T20:00").igd).toEqual([]);
    expect(hitung({ igd: igd("2026-12-01T08:00"), menungguAdmisi: true }, mutasi, "2026-12-03T08:00").igd).toEqual(["01 ICU", "02 ICU"]);
  });

  it("diadmisi beberapa hari sesudah pulang dari IGD: jedanya tidak dihitung, di tagihan maupun klaim", () => {
    const anggota = [igd("2026-12-01T10:00", "2026-12-03T10:00"), inap("2026-12-08T09:00", "2026-12-08T20:00")];
    const mutasi = { igd: [pindah("2026-12-01T11:00", null, "ICU")] };
    expect(hitung({ igd: anggota[0], rawatInap: anggota[1] }, mutasi)).toEqual({ igd: ["01 ICU", "02 ICU"], ri: ["08 Kelas_2"] });
    const klaim = alokasiHari(segmenEpisode(anggota, new Map(Object.entries(mutasi)), anggota[1].selesaiAt), TZ);
    expect(klaim.filter((h) => h.kelas === "ICU")).toHaveLength(2);
  });

  it("malam sesudah IGD ditutup tetap dihitung bila admisinya menyusul kurang dari sehari", () => {
    const hasil = hitung(
      { igd: igd("2026-12-01T10:00", "2026-12-02T22:00"), rawatInap: inap("2026-12-03T01:00", "2026-12-04T10:00") },
      { igd: [pindah("2026-12-01T11:00", null, "ICU")] },
    );
    expect(hasil).toEqual({ igd: ["01 ICU", "02 ICU"], ri: ["03 Kelas_2"] });
  });

  it("diadmisi lalu pulang di hari yang sama: malamnya sudah ditagih di IGD, sama dengan rawat inap langsung", () => {
    const hasil = hitung(
      { igd: igd("2026-12-01T20:00", "2026-12-03T08:00"), rawatInap: inap("2026-12-03T08:00", "2026-12-03T20:00", "ICU") },
      { igd: [pindah("2026-12-01T21:00", null, "ICU")] },
    );
    expect(hasil).toEqual({ igd: ["01 ICU", "02 ICU"], ri: [] });
    expect(hitung({ rawatInap: inap("2026-12-01T20:00", "2026-12-03T20:00", "ICU") }, {}).ri).toEqual(["01 ICU", "02 ICU"]);
  });

  it("tidak jadi dirawat inap: beberapa jam di ICU tetap satu hari", () => {
    expect(hitung({ igd: igd("2026-12-01T08:00", "2026-12-01T20:00") }, { igd: [pindah("2026-12-01T10:00", null, "NICU")] }).igd).toEqual(["01 NICU"]);
  });

  it("malam di ruang IGD tidak ditagih, dan pasien tanpa ICU tidak berubah hitungannya", () => {
    const hasil = hitung({ igd: igd("2026-12-01T20:00", "2026-12-02T09:00"), rawatInap: inap("2026-12-02T08:00", "2026-12-02T20:00") }, {});
    expect(hasil).toEqual({ igd: [], ri: ["02 Kelas_2"] });
    const denganIcu = hitung(
      { igd: igd("2026-12-01T20:00", "2026-12-03T09:00"), rawatInap: inap("2026-12-03T08:00", "2026-12-04T20:00") },
      { igd: [pindah("2026-12-02T10:00", null, "ICU")] },
    );
    expect(denganIcu).toEqual({ igd: ["02 ICU"], ri: ["03 Kelas_2"] });
  });
});
