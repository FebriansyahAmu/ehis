import { describe, expect, it } from "vitest";
import { checkin, createAntrean, emitTask, getAntrean, lengkapiAntrean, resendTask } from "./antreanStore";
import { dokterAntrean, namaAntrean, poliAntrean, tujuanAntrean } from "./tampil";

const kirim = (kode: string) => getAntrean(kode)?.tasks.map((t) => [t.taskid, t.kirim]);

describe("nomor loket admisi pasien baru", () => {
  it("task tertahan sampai loket mengisi poli dan dokter, lalu terkirim dengan jam aslinya", () => {
    const { kodebooking, nomorAntrean } = createAntrean({ jenisPasien: "Baru", caraBayar: "BPJS", pasien: { nama: "" }, poli: "", dokter: "" });
    expect(nomorAntrean).toMatch(/^L-\d+$/);
    checkin(kodebooking, 1000);
    expect(kirim(kodebooking)).toEqual([[1, "pending"]]);
    expect(resendTask(kodebooking, 1)).toBe(false);

    lengkapiAntrean(kodebooking, { noRM: "26120001" });
    emitTask(kodebooking, 2, 2000);
    expect(kirim(kodebooking)).toEqual([[1, "pending"], [2, "pending"]]);

    lengkapiAntrean(kodebooking, { noRM: "lain", nama: "Nadia Safitri", poli: "Mata", dokter: "dr. Lestari" });
    expect(kirim(kodebooking)).toEqual([[1, "terkirim"], [2, "terkirim"]]);
    const rec = getAntrean(kodebooking);
    expect(rec?.tasks.map((t) => t.waktu)).toEqual([1000, 2000]);
    expect(rec?.pasien).toEqual({ noRM: "26120001", nama: "Nadia Safitri" });
    expect(rec?.nomorAntrean).toBe(nomorAntrean);
  });

  it("tidak menimpa data yang sudah ada", () => {
    const { kodebooking } = createAntrean({ jenisPasien: "Lama", caraBayar: "Umum", pasien: { nama: "Joko" }, kodepoli: "JAN", poli: "Jantung", dokter: "dr. A" });
    checkin(kodebooking, 1000);
    lengkapiAntrean(kodebooking, { nama: "Budi", poli: "Mata", dokter: "dr. B" });
    expect(getAntrean(kodebooking)).toMatchObject({ pasien: { nama: "Joko" }, poli: "Jantung", dokter: "dr. A", nomorAntrean: "J-1" });
    expect(kirim(kodebooking)).toEqual([[3, "terkirim"]]);
  });

  it("layar petugas tetap punya teks untuk yang kosong", () => {
    const r = createAntrean({ jenisPasien: "Baru", caraBayar: "Umum", pasien: { nama: "" }, poli: "", dokter: "" });
    expect([namaAntrean(r), poliAntrean(r), dokterAntrean(r)]).toEqual(["Pasien baru", "Poli belum dipilih", "Dokter dipilih di loket"]);
    expect(tujuanAntrean(r)).toBe("Poli dan dokter dipilih di loket");
    expect(tujuanAntrean({ ...r, kodepoli: "JAN", poli: "Jantung", dokter: "dr. A" })).toBe("Jantung, dr. A");
  });
});
