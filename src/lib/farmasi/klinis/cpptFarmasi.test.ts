import { describe, expect, it } from "vitest";
import { cpptEfekSamping, cpptHasil, cpptMasalah } from "./cpptFarmasi";

const obat = [{ resepItemId: null, nama: "Amoksisilin 500 mg" }];

describe("cpptFarmasi", () => {
  it("masalah terkait obat memuat obat, rekomendasi, dan dokternya", () => {
    expect(cpptMasalah({ kategori: "Dosis terlalu tinggi", uraian: "eGFR 25", rekomendasi: "Turunkan ke 2 x 500 mg", dokterId: "d", dokter: "dr. Budi" }, obat)).toEqual({
      subjektif: null,
      objektif: "Obat: Amoksisilin 500 mg",
      asesmen: "Masalah terkait obat, dosis terlalu tinggi: eGFR 25",
      planning: "Turunkan ke 2 x 500 mg",
      instruksi: "Diberitahukan kepada dr. Budi",
    });
  });

  it("efek samping menyebut keseriusan, kausalitas, dan alergi", () => {
    const isi = cpptEfekSamping({
      waktu: "", gejala: ["ruam", "gatal"], uraian: undefined, serius: ["Mengancam jiwa"], tindakan: "Dihentikan", kesudahan: "Belum sembuh", alergi: "Berat", kausalitas: "Dapat terjadi", naranjo: {},
    }, obat, "26 Des 2026 09.00");
    expect(isi.objektif).toBe("ruam, gatal, mulai 26 Des 2026 09.00");
    expect(isi.asesmen).toBe(
      "Dugaan efek samping obat: Amoksisilin 500 mg; serius (mengancam jiwa); kausalitas dapat terjadi (probable); dicatat sebagai alergi derajat berat",
    );
    expect(isi.planning).toBe("Obat dihentikan. Kesudahan: belum sembuh");
  });

  it("hasil pemantauan hanya ditulis bila ada rekomendasi", () => {
    const rencana = { tujuan: "kalium normal", parameter: [{ id: "p1", nama: "Kalium", satuan: "mmol/L", bawah: 3.5, atas: 5, frekuensi: "Harian" }] };
    const hasil = { jenis: "Hasil", waktu: "", nilai: [{ parameter: "p1", nilai: "5,8" }], penilaian: "Belum tercapai", rekomendasi: undefined } as const;
    expect(cpptHasil(rencana, obat, { ...hasil, nilai: [...hasil.nilai] }, () => "")).toBeNull();
    expect(cpptHasil(rencana, obat, { ...hasil, nilai: [...hasil.nilai], rekomendasi: "Hentikan KCl" }, () => "")).toMatchObject({
      objektif: "Kalium 5,8 mmol/L (di atas target)",
      planning: "Hentikan KCl",
    });
  });

  it("nilai dari Lab menyebut asal dan waktu sampelnya", () => {
    const rencana = { tujuan: "kalium normal", parameter: [{ id: "p1", nama: "Kalium", satuan: "mmol/L", bawah: 3.5, atas: 5, frekuensi: "Harian" }] };
    const nilai = [{ parameter: "p1", nilai: "4,1", asal: "Lab" as const, diperiksa: "2026-12-26T22:10:00.000Z" }];
    const isi = cpptHasil(rencana, obat, { jenis: "Hasil", waktu: "", nilai, penilaian: "Tercapai", rekomendasi: "Teruskan" }, (iso) => iso.slice(0, 10));
    expect(isi?.objektif).toBe("Kalium 4,1 mmol/L, Lab 2026-12-26");
  });
});
