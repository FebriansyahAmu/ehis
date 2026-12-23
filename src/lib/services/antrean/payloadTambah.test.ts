import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/antrean/antreanDal", () => ({}));
vi.mock("@/lib/services/bpjs/antreanRs", () => ({}));
vi.mock("@/lib/services/actorName", () => ({ namaTampilPegawai: (p: { namaLengkap: string }) => p.namaLengkap }));

import type { AntreanKirimEntity } from "@/lib/dal/antrean/antreanDal";
import { susunTambah } from "./payloadTambah";

const LENGKAP = { kodeDokter: "12345", nik: "0000000000000001", noKartu: "0000000000001", terpakai: { jkn: 3, nonJkn: 1 } };

const antrean = (ubah: Partial<AntreanKirimEntity> = {}): AntreanKirimEntity =>
  ({
    kodebooking: "261223ABCDEF",
    tanggal: new Date("2026-12-23T00:00:00.000Z"),
    createdAt: new Date("2026-12-22T22:00:00.000Z"),
    jenisPasien: "Lama",
    caraBayar: "BPJS",
    awalan: "JAN",
    angka: 4,
    jenisKunjungan: 3,
    nomorReferensi: "REF-1",
    estimasiAt: null,
    pasien: { noRm: "26120001", noHp: "08120000000" },
    poli: { kodeBpjs: "JAN", location: { nama: "Poli Jantung" } },
    dokter: { pegawai: { namaLengkap: "dr. Uji" } },
    slot: { hari: 3, jamMulai: "08:00", jamSelesai: "12:00", kuotaJkn: 10, kuotaNonJkn: 5, menitPerPasien: 10 },
    ...ubah,
  }) as AntreanKirimEntity;

describe("susunTambah", () => {
  it("menyusun payload antrean/add untuk pasien JKN", () => {
    const hasil = susunTambah(antrean(), LENGKAP);
    expect(hasil).toMatchObject({
      ok: true,
      payload: {
        jenispasien: "JKN",
        nomorkartu: LENGKAP.noKartu,
        pasienbaru: 0,
        kodedokter: 12345,
        jampraktek: "08:00-12:00",
        jeniskunjungan: 3,
        nomorreferensi: "REF-1",
        nomorantrean: "JAN-04",
        angkaantrean: 4,
        sisakuotajkn: 7,
        sisakuotanonjkn: 4,
        estimasidilayani: new Date("2026-12-23T01:30:00.000Z").getTime(),
      },
    });
  });

  it("sesudah didaftarkan, nomor poli yang dilaporkan", () => {
    const diPoli = { awalan: "A", angka: 9, poliAwalan: "JAN", poliAngka: 4 };
    const payload = { nomorantrean: "JAN-04", angkaantrean: 4 };
    expect(susunTambah(antrean(diPoli), LENGKAP)).toMatchObject({ payload });
    expect(susunTambah(antrean({ ...diPoli, farmasiAwalan: "G", farmasiAngka: 2 }), LENGKAP)).toMatchObject({ payload });
  });

  it("pasien umum dikirim tanpa nomor kartu dan rujukan", () => {
    expect(susunTambah(antrean({ caraBayar: "Umum" }), LENGKAP)).toMatchObject({
      ok: true,
      payload: { jenispasien: "NON JKN", nomorkartu: "", nomorreferensi: "" },
    });
  });

  it.each([
    ["pasien", { pasien: null }, {}],
    ["NIK", {}, { nik: "" }],
    ["kartu BPJS", {}, { noKartu: "" }],
    ["poli", { poli: null }, {}],
    ["Dokter", {}, { kodeDokter: "" }],
    ["Jadwal", { slot: null }, {}],
  ])("menyebut data %s yang kurang", (kata, ubah, pelengkap) => {
    const hasil = susunTambah(antrean(ubah), { ...LENGKAP, ...pelengkap });
    expect(hasil.ok).toBe(false);
    expect(hasil.ok ? "" : hasil.alasan).toContain(kata);
  });
});
