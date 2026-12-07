// Uji segmen rawat — aturan hari yang dipakai bersama tagihan akomodasi & E-Klaim. Zona ditetapkan eksplisit
// (Asia/Jakarta, +07:00) agar hasil tidak bergantung zona mesin.

import { describe, expect, it } from "vitest";
import { alokasiHari, hariPerKelas, hariRawatKunjungan, segmenEpisode, susunSegmen, type MutasiKelas } from "./segmenRawat";

const TZ = "Asia/Jakarta";
const t = (s: string) => new Date(`${s}+07:00`);
const mut = (at: string, dari: string | null, ke: string | null): MutasiKelas => ({ selesaiAt: t(at), dariKelas: dari, keKelas: ke });
const hitung = (h: ReturnType<typeof alokasiHari>) => Object.fromEntries(hariPerKelas(h));

describe("hariRawatKunjungan", () => {
  it("tanpa mutasi: hari masuk dihitung, hari pulang tidak", () => {
    const h = hariRawatKunjungan({ waktuKunjungan: t("2026-12-01T10:00"), selesaiAt: t("2026-12-04T09:00"), kelas: "Kelas_2" }, [], undefined, TZ);
    expect(h.map((x) => x.tanggal)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(hitung(h)).toEqual({ Kelas_2: 3 });
  });

  it("masuk & pulang di hari yang sama = 1 hari", () => {
    const h = hariRawatKunjungan({ waktuKunjungan: t("2026-12-01T08:00"), selesaiAt: t("2026-12-01T20:00"), kelas: "Kelas_3" }, [], undefined, TZ);
    expect(hitung(h)).toEqual({ Kelas_3: 1 });
  });

  it("kelas awal dari mutasi pertama, bukan kelas kunjungan (sudah ditimpa ruangan terakhir)", () => {
    const h = hariRawatKunjungan(
      { waktuKunjungan: t("2026-12-01T10:00"), selesaiAt: t("2026-12-05T10:00"), kelas: "Kelas_1" },
      [mut("2026-12-02T15:00", "ICU", "Kelas_1")],
      undefined,
      TZ,
    );
    expect(h.map((x) => x.kelas)).toEqual(["ICU", "Kelas_1", "Kelas_1", "Kelas_1"]);
  });

  it("bangsal → ICU dua malam → bangsal: tiap tengah malam ke ruangan saat itu", () => {
    const h = hariRawatKunjungan(
      { waktuKunjungan: t("2026-12-01T10:00"), selesaiAt: t("2026-12-06T10:00"), kelas: "Kelas_2" },
      [mut("2026-12-02T09:00", "Kelas_2", "ICU"), mut("2026-12-04T11:00", "ICU", "Kelas_2")],
      undefined,
      TZ,
    );
    expect(h.map((x) => x.kelas)).toEqual(["Kelas_2", "ICU", "ICU", "Kelas_2", "Kelas_2"]);
    expect(h.some((x) => x.minimum)).toBe(false);
  });

  it("ICU kurang dari semalam = 1 hari, diambil dari hari bangsal yang sama; total tetap", () => {
    const h = hariRawatKunjungan(
      { waktuKunjungan: t("2026-12-01T10:00"), selesaiAt: t("2026-12-04T10:00"), kelas: "Kelas_2" },
      [mut("2026-12-02T09:00", "Kelas_2", "ICU"), mut("2026-12-02T20:00", "ICU", "Kelas_2")],
      undefined,
      TZ,
    );
    expect(h).toHaveLength(3);
    expect(h[1]).toEqual({ tanggal: "2026-12-02", kelas: "ICU", minimum: true });
    expect(hitung(h)).toEqual({ Kelas_2: 2, ICU: 1 });
  });

  it("masuk-pulang sehari lewat ICU singkat = 1 hari ICU", () => {
    const h = hariRawatKunjungan(
      { waktuKunjungan: t("2026-12-01T06:00"), selesaiAt: t("2026-12-01T22:00"), kelas: "Kelas_3" },
      [mut("2026-12-01T08:00", "Kelas_3", "ICU"), mut("2026-12-01T14:00", "ICU", "Kelas_3")],
      undefined,
      TZ,
    );
    expect(hitung(h)).toEqual({ ICU: 1 });
  });

  it("ICU & HCU sama-sama tanpa malam, hanya satu hari bangsal: ICU didahulukan", () => {
    const h = hariRawatKunjungan(
      { waktuKunjungan: t("2026-12-01T06:00"), selesaiAt: t("2026-12-01T22:00"), kelas: "Kelas_3" },
      [mut("2026-12-01T08:00", "Kelas_3", "HCU"), mut("2026-12-01T10:00", "HCU", "ICU"), mut("2026-12-01T14:00", "ICU", "Kelas_3")],
      undefined,
      TZ,
    );
    expect(hitung(h)).toEqual({ ICU: 1 });
  });

  it("mutasi ke bed lain berkelas sama tidak memecah segmen", () => {
    const seg = susunSegmen({
      mulai: t("2026-12-01T10:00"),
      selesai: t("2026-12-03T10:00"),
      kelasKini: "ICU",
      mutasi: [mut("2026-12-02T10:00", "ICU", "ICU")],
    });
    expect(seg).toHaveLength(1);
  });
});

describe("segmenEpisode", () => {
  it("IGD (malam pertama) lalu rawat inap: total hari = lama rawat episode", () => {
    const seg = segmenEpisode(
      [
        { id: "igd", waktuKunjungan: t("2026-12-01T21:00"), kelas: null },
        { id: "ri", waktuKunjungan: t("2026-12-02T03:00"), kelas: "Kelas_2" },
      ],
      new Map([["ri", [mut("2026-12-03T08:00", "ICU", "Kelas_2")]]]),
      t("2026-12-05T10:00"),
    );
    const h = alokasiHari(seg, TZ);
    expect(h.map((x) => x.kelas)).toEqual([null, "ICU", "Kelas_2", "Kelas_2"]);
  });

  it("belum pulang → tanpa segmen", () => {
    expect(segmenEpisode([{ id: "ri", waktuKunjungan: t("2026-12-01T10:00"), kelas: "ICU" }], new Map(), null)).toEqual([]);
  });
});
