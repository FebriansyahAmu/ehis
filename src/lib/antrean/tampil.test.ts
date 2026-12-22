import { describe, expect, it } from "vitest";
import { dokterAntrean, namaAntrean, poliAntrean, tujuanAntrean } from "./tampil";
import type { AntreanRecord } from "./types";

const KOSONG: AntreanRecord = {
  kodebooking: "X",
  tanggal: "",
  jenisPasien: "Baru",
  sumber: "Onsite",
  caraBayar: "Umum",
  pasien: { nama: "" },
  poli: "",
  dokter: "",
  nomorAntrean: "A-01",
  angkaAntrean: 1,
  status: "MenungguAdmisi",
  tasks: [],
  createdAt: 0,
};

describe("teks antrean di layar petugas", () => {
  it("tetap ada untuk data yang belum diisi loket", () => {
    expect([namaAntrean(KOSONG), poliAntrean(KOSONG), dokterAntrean(KOSONG)]).toEqual([
      "Pasien baru",
      "Poli belum dipilih",
      "Dokter dipilih di loket",
    ]);
    expect(tujuanAntrean(KOSONG)).toBe("Poli dan dokter dipilih di loket");
  });

  it("menyebut poliklinik dan dokternya", () => {
    expect(tujuanAntrean({ ...KOSONG, kodepoli: "JAN", poli: "Jantung", dokter: "dr. A" })).toBe("Jantung, dr. A");
  });
});
