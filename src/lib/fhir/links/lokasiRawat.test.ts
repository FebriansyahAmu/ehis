import { describe, expect, it } from "vitest";
import { toFhirEncounter, type LocalEncounter } from "../adapters/encounter";
import { periodeLokasi, riwayatLokasi, type PindahRuangan } from "./lokasiRawat";

const hari = (tgl: number, jam = 0) => new Date(Date.UTC(2026, 11, tgl, jam));
const pindah = (selesaiAt: Date, dari: [string | null, string | null], ke: [string, string | null]): PindahRuangan => ({
  selesaiAt, dariRuanganId: dari[0], dariKelas: dari[1], keRuanganId: ke[0], keKelas: ke[1],
});
const KE_ICU = pindah(hari(3, 8), ["melati", "Kelas_2"], ["icu", "ICU"]);
const KEMBALI = pindah(hari(4, 9), ["icu", "ICU"], ["melati", "Kelas_2"]);
const kini = { ruanganId: "melati", kelas: "Kelas_2" };

describe("riwayat lokasi", () => {
  it("bangsal, ICU, lalu bangsal menjadi tiga lokasi berurutan", () => {
    expect(riwayatLokasi(kini, [KEMBALI, KE_ICU])).toEqual([
      { ruanganId: "melati", kelas: "Kelas_2", mulai: null, selesai: hari(3, 8) },
      { ruanganId: "icu", kelas: "ICU", mulai: hari(3, 8), selesai: hari(4, 9) },
      { ruanganId: "melati", kelas: "Kelas_2", mulai: hari(4, 9), selesai: null },
    ]);
  });

  it("pindah bed di ruangan yang sama tetap satu lokasi", () => {
    expect(riwayatLokasi(kini, [pindah(hari(2), ["melati", "Kelas_2"], ["melati", "Kelas_2"])])).toEqual([
      { ruanganId: "melati", kelas: "Kelas_2", mulai: null, selesai: null },
    ]);
  });

  it("tanpa mutasi memakai ruangan sekarang, ruangan asal yang tidak tercatat dilewati", () => {
    expect(riwayatLokasi(kini, [])).toHaveLength(1);
    expect(riwayatLokasi({ ruanganId: null, kelas: null }, [])).toEqual([]);
    expect(riwayatLokasi({ ruanganId: "icu", kelas: null }, [pindah(hari(2), [null, null], ["icu", "ICU"])])).toEqual([
      { ruanganId: "icu", kelas: "ICU", mulai: hari(2), selesai: null },
    ]);
  });
});

describe("periode lokasi", () => {
  const kunjungan = { datang: hari(1), pulang: hari(5) };
  it("tidak keluar dari rentang kunjungan", () => {
    expect(periodeLokasi({ mulai: null, selesai: null }, kunjungan)).toEqual({ start: hari(1), end: hari(5) });
    expect(periodeLokasi({ mulai: hari(4), selesai: hari(9) }, kunjungan)).toEqual({ start: hari(4), end: hari(5) });
    expect(periodeLokasi({ mulai: null, selesai: null }, { datang: hari(1), pulang: null })).toEqual({ start: hari(1), end: null });
    expect(periodeLokasi({ mulai: hari(6), selesai: null }, kunjungan)).toBeNull();
    expect(periodeLokasi({ mulai: null, selesai: hari(1) }, kunjungan)).toBeNull();
  });
});

describe("Encounter.location", () => {
  const rawat: LocalEncounter = {
    noKunjungan: "RI/2026/00001", unit: "RawatInap", status: "Completed",
    waktuKunjungan: hari(1), dilayaniAt: hari(1, 1), selesaiAt: hari(5), kelas: "Kelas_2", kelasHak: null, titipan: false,
  };
  const lokasi = riwayatLokasi(kini, [KE_ICU, KEMBALI]).map((l) => ({ ...l, ihsId: `L-${l.ruanganId}`, nama: l.ruanganId }));
  const kirim = (status: "finished" | "in-progress") =>
    toFhirEncounter(rawat, { orgId: "org", patient: { ihsId: "P1", nama: "Pasien" }, locations: lokasi }, status).location as
      { location: { reference: string }; period: { start: string; end?: string }; extension?: object[] }[];

  it("berurutan tanpa jeda, dan kelas mengikuti ruangannya", () => {
    const [bangsal, icu, kembali] = kirim("finished");
    expect(icu.location.reference).toBe("Location/L-icu");
    expect(bangsal.period.end).toBe(icu.period.start);
    expect(icu.period.end).toBe(kembali.period.start);
    expect(new Date(kembali.period.end!)).toEqual(hari(5));
    expect(bangsal.extension).toBeDefined();
    expect(icu.extension).toBeUndefined();
  });

  it("selama dirawat lokasi terakhir belum berakhir", () => {
    expect(kirim("in-progress").map((l) => Boolean(l.period.end))).toEqual([true, true, false]);
  });
});
