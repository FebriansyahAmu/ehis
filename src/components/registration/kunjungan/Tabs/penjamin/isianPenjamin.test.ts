import { afterEach, describe, expect, it, vi } from "vitest";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import type { BpjsData } from "../sep/sepTypes";
import { bukaPenjamin, dataBerubah, dataTersimpan, DRAF_PENJAMIN, type IsianPenjamin } from "./isianPenjamin";
import { DRAF_SEP, isianAwalSep, langkahSep, pulihkanSep, terapkanRujukan, type KonteksSep } from "./terbitSep/isianTerbitSep";

vi.stubGlobal("window", { addEventListener: vi.fn(), removeEventListener: vi.fn() });

const HARI_MS = 86_400_000;
const peserta: BpjsData = {
  noKartu: "0001234567890", nama: "Pasien Uji", nik: "", kelas: "Kelas III", status: "Aktif", jenis: "PBI", fktp: "Klinik", berlakuSd: "",
};
const pasien = (penjamin: object) => ({ noRM: "26120001", noHp: "0812", penjamin }) as unknown as PatientMaster;
const kunjungan = (lain: object = {}) => ({ id: "k1", unit: "Rawat Jalan", poli: "INT", kodeICD: "I10, E11", ...lain }) as unknown as KunjunganRecord;
const konteks = (lain: Partial<KonteksSep> = {}): KonteksSep => ({
  patient: pasien({ tipe: "BPJS_PBI", nama: "BPJS" }), kunjungan: kunjungan(), peserta, petugas: "Petugas", ...lain,
});

const AWAL: IsianPenjamin = { jenis: "umum", nama: "", polis: "", kpj: "", peserta: null };

afterEach(() => {
  DRAF_PENJAMIN.buang("k1");
  DRAF_SEP.buang("k1");
  vi.useRealTimers();
});

describe("data penjamin tersimpan", () => {
  it("memisahkan BPJS Ketenagakerjaan dari asuransi lain", () => {
    expect(dataTersimpan(pasien({ tipe: "Asuransi", nama: "PT Sehat", noPolis: "P1" }))).toEqual({ nama: "PT Sehat", polis: "P1", kpj: "" });
    expect(dataTersimpan(pasien({ tipe: "Asuransi", nama: "BPJS Ketenagakerjaan", noPolis: "K1" }))).toEqual({ nama: "", polis: "", kpj: "K1" });
    expect(dataTersimpan(pasien({ tipe: "Umum", nama: "Umum" }))).toEqual({ nama: "", polis: "", kpj: "" });
  });

  it("hanya membandingkan isian milik jenis yang dipilih", () => {
    const tersimpan = { nama: "PT Sehat", polis: "P1", kpj: "" };
    expect(dataBerubah({ ...AWAL, ...tersimpan, jenis: "asuransi", nama: " PT Sehat " }, tersimpan)).toBe(false);
    expect(dataBerubah({ ...AWAL, ...tersimpan, jenis: "asuransi", polis: "P2" }, tersimpan)).toBe(true);
    expect(dataBerubah({ ...AWAL, ...tersimpan, jenis: "umum", polis: "P2" }, tersimpan)).toBe(false);
  });
});

describe("bukaPenjamin", () => {
  it("memakai isian awal bila tidak ada isian tertahan", () => {
    expect(bukaPenjamin("k1", AWAL)).toEqual({ isian: AWAL, pada: null });
  });

  it("isian SEP yang tertahan membuka BPJS dengan peserta yang sama", () => {
    DRAF_SEP.tulis("k1", { tab: "pasien:p1" }, { peserta, isian: isianAwalSep(konteks()), langkah: "sep" });
    expect(bukaPenjamin("k1", AWAL).isian).toEqual({ ...AWAL, jenis: "bpjs-jkn", peserta });
  });

  it("hasil cek kepesertaan dari hari lain tidak dipakai lagi", () => {
    vi.useFakeTimers({ now: Date.now() - HARI_MS });
    DRAF_PENJAMIN.tulis("k1", { tab: "pasien:p1" }, { ...AWAL, jenis: "bpjs-jkn", peserta });
    vi.useRealTimers();
    expect(bukaPenjamin("k1", AWAL).isian).toEqual({ ...AWAL, jenis: "bpjs-jkn" });
  });

  it("isian penjamin hari ini tidak menghidupkan lagi hasil cek lama di isian SEP", () => {
    vi.useFakeTimers({ now: Date.now() - HARI_MS });
    DRAF_SEP.tulis("k1", { tab: "pasien:p1" }, { peserta, isian: isianAwalSep(konteks()), langkah: "sep" });
    vi.useRealTimers();
    DRAF_PENJAMIN.tulis("k1", { tab: "pasien:p1" }, { ...AWAL, jenis: "bpjs-jkn" });
    expect(bukaPenjamin("k1", AWAL).isian.peserta).toBeNull();
  });
});

describe("isian Terbitkan SEP", () => {
  it("menurunkan rujukan tanpa menimpa diagnosa pilihan petugas", () => {
    const rujukan = { source: "kontrol", noRujukan: "S1", diagnosa: { code: "N18", name: "CKD" } } as const;
    const awal = isianAwalSep(konteks());
    expect(awal.sep.diagAwal).toBe("I10");
    expect(terapkanRujukan({ ...awal, rujukan }, kunjungan()).sep).toMatchObject({
      noRujukan: "S1", asalRujukan: "2", ppkRujukan: awal.sep.ppkPelayanan, diagAwal: "N18",
    });
    const dipilih = { ...awal, rujukan, diag: { code: "J18", name: "Pneumonia" } };
    expect(terapkanRujukan(dipilih, kunjungan()).diag?.code).toBe("J18");
  });

  it("hanya memulihkan isian untuk kartu yang sama", () => {
    const isi = { peserta, isian: isianAwalSep(konteks()), langkah: "periksa" as const };
    expect(pulihkanSep({ isi, pada: Date.now() }, konteks())).toEqual({ isian: isi.isian, langkah: "periksa" });
    expect(pulihkanSep({ isi, pada: Date.now() }, konteks({ peserta: { ...peserta, noKartu: "0009999999999" } }))).toBeNull();
    expect(pulihkanSep(null, konteks())).toBeNull();
  });

  it("memakai hak kelas dan jenis peserta dari cek kepesertaan terbaru", () => {
    const isi = { peserta, isian: isianAwalSep(konteks()), langkah: "sep" as const };
    const terbaru = konteks({ peserta: { ...peserta, kelas: "Kelas II", jenis: "Non-PBI" } });
    const harapan = { klsRawatHak: "2", jenisPeserta: "Non-PBI" };
    expect(pulihkanSep({ isi, pada: Date.now() }, terbaru)?.isian.sep).toMatchObject(harapan);
    expect(pulihkanSep({ isi, pada: Date.now() - HARI_MS }, terbaru)?.isian.sep).toMatchObject(harapan);
  });

  it("isian dari hari lain memakai tanggal SEP hari ini dan mulai dari langkah pertama", () => {
    const awal = isianAwalSep(konteks());
    const isi = { peserta, isian: { ...awal, sep: { ...awal.sep, tglSep: "2020-01-01", catatan: "Uji" } }, langkah: "periksa" as const };
    const hasil = pulihkanSep({ isi, pada: Date.now() - HARI_MS }, konteks());
    expect(hasil?.isian.sep).toMatchObject({ tglSep: awal.sep.tglSep, catatan: "Uji" });
    expect(hasil?.langkah).toBe(langkahSep(kunjungan())[0]);
  });
});
