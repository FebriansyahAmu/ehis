import { describe, expect, it } from "vitest";
import type { Rencana } from "@/lib/antrean/apm/rencana";
import type { AntreanRecord } from "@/lib/antrean/types";
import { AWAL, langkahLayar, reducer, type Aksi } from "./apmState";

const RENCANA: Rencana = { caraBayar: "BPJS", poliKode: "JAN", kodeDokter: "D-JAN-1", dokterOtomatis: false, dasar: null };
const jalan = (...aksi: Aksi[]) => aksi.reduce(reducer, AWAL);
const label = (s: typeof AWAL) => langkahLayar(s).map((l) => l.label);

describe("perpindahan layar anjungan", () => {
  it("Ubah dari Periksa kembali ke Periksa tanpa menumpuk riwayat", () => {
    const tujuan = jalan({ type: "ke", layar: "cari" }, { type: "ke", layar: "periksa", ubah: { rencana: RENCANA } }, { type: "ke", layar: "tujuan" });
    expect(reducer(tujuan, { type: "mundur" }).layar).toBe("periksa");
    const periksa = reducer(tujuan, { type: "ke", layar: "periksa" });
    expect(periksa.riwayat).toEqual(["beranda", "cari"]);
    expect(reducer(periksa, { type: "mundur" }).layar).toBe("cari");
  });

  it("isian bertahan saat mundur, dan terhapus begitu sampai di beranda", () => {
    const periksa = jalan({ type: "ke", layar: "cari" }, { type: "isi", isian: { kunci: "2025003" } }, { type: "ke", layar: "periksa", ubah: { rencana: RENCANA } });
    const cari = reducer(periksa, { type: "mundur" });
    expect(cari.isian.kunci).toBe("2025003");
    expect(cari.rencana).toEqual(RENCANA);
    expect(reducer(cari, { type: "mundur" })).toEqual(AWAL);
  });

  it("penunjuk langkah mengikuti jalurnya", () => {
    const booking = { kodebooking: "X" } as AntreanRecord;
    expect(label(jalan({ type: "ke", layar: "cari" }))).toEqual(["Data pasien", "Poliklinik", "Periksa"]);
    expect(label(jalan({ type: "ke", layar: "cari" }, { type: "ke", layar: "periksa", ubah: { booking } }))).toEqual(["Data pasien", "Periksa"]);
    expect(label(jalan({ type: "ke", layar: "booking" }, { type: "ke", layar: "periksa", ubah: { booking } }))).toEqual(["Kode booking", "Periksa"]);
    expect(label(jalan({ type: "ke", layar: "baru" }))).toEqual([]);
  });
});
