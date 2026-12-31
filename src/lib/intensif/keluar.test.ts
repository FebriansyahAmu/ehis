import { describe, expect, it } from "vitest";
import { kekurangan, keluarIntensif, perluAlasanMalam, sebutBelumDiputuskan, siapKeluar, susunSyarat, tulisKekurangan, type KeadaanKeluar } from "./keluar";

const KINI = new Date("2027-01-01T06:00:00.000Z");
const jamLalu = (jam: number) => new Date(KINI.getTime() - jam * 3_600_000);
const penilaian = (isi: Partial<NonNullable<KeadaanKeluar["penilaian"]>> = {}) =>
  ({ memenuhi: true, dokter: "dr. Rina", disetujuiAt: jamLalu(1), createdAt: jamLalu(1), ...isi });
const LENGKAP: KeadaanKeluar = { kriteriaBerlaku: true, penilaian: penilaian(), obat: [], alat: [], diputuskanAt: null, pindah: { lembarDiisiAt: jamLalu(1) } };
const kurangDari = (isi: Partial<KeadaanKeluar>) => kekurangan(susunSyarat({ ...LENGKAP, ...isi }, KINI)).map(({ kunci, ket }) => [kunci, ket]);

describe("keluarIntensif", () => {
  it("berlaku untuk pindah ke bangsal, IGD, dan turun ke HCU", () => {
    expect([["ICU", "Kelas_1"], ["HCU", "Kelas_3"], ["NICU", null], ["ICU", "HCU"]].map(([dari, ke]) => keluarIntensif(dari, ke))).toEqual([true, true, true, true]);
  });

  it("tidak berlaku saat pasien naik, pindah sesama jenis, atau baru masuk", () => {
    expect([["HCU", "ICU"], ["ICU", "ICCU"], ["ICU", "ICU"], ["Kelas_1", "ICU"], ["Kelas_1", "Kelas_2"]].map(([dari, ke]) => keluarIntensif(dari, ke)))
      .toEqual([false, false, false, false, false]);
  });
});

describe("perluAlasanMalam", () => {
  it("meminta alasan dari pukul 19.00 sampai sebelum 07.00", () => {
    expect([18, 19, 23, 0, 6, 7].map((jam) => perluAlasanMalam("ICU", "Kelas_1", jam))).toEqual([false, true, true, true, true, false]);
  });

  it("tidak meminta alasan bila pasien tetap di ruangan intensif", () => {
    expect(perluAlasanMalam("ICU", "HCU", 22)).toBe(false);
  });
});

describe("susunSyarat", () => {
  it("tidak menahan pasien yang semua syaratnya selesai", () => {
    expect(kurangDari({})).toEqual([]);
    expect(kurangDari({ obat: [{ nama: "Ceftriaxone", dilanjutkan: true }], alat: [{ nama: "NaCl 0,9%", dilanjutkan: true }] })).toEqual([]);
  });

  it("menahan pasien yang penilaian keluarnya belum memenuhi", () => {
    expect(kurangDari({ penilaian: null })).toEqual([["penilaian", "Belum dinilai"]]);
    expect(kurangDari({ penilaian: penilaian({ memenuhi: false }) })).toEqual([["penilaian", "Dinilai belum siap keluar"]]);
    expect(kurangDari({ penilaian: penilaian({ disetujuiAt: null }) })).toEqual([["penilaian", "Menunggu konfirmasi dr. Rina"]]);
    expect(kurangDari({ penilaian: penilaian({ createdAt: jamLalu(25) }) })).toEqual([["penilaian", "Penilaiannya sudah lewat 24 jam, nilai ulang"]]);
  });

  it("tidak menahan pasien karena kriteria yang masih Draf", () => {
    expect(kurangDari({ kriteriaBerlaku: false, penilaian: null })).toEqual([]);
    expect(kurangDari({ kriteriaBerlaku: false, penilaian: penilaian({ memenuhi: false }) })).toEqual([]);
  });

  it("menyebut paling banyak tiga nama, sisanya dihitung", () => {
    expect(sebutBelumDiputuskan(["A", "B", "C"])).toBe("A, B, C belum diputuskan");
    expect(sebutBelumDiputuskan(["A", "B", "C", "D", "E"])).toBe("A, B, C, dan 2 lainnya belum diputuskan");
  });

  it("menyebut obat dan infus yang belum diputuskan", () => {
    const kurang = kekurangan(susunSyarat({
      ...LENGKAP,
      obat: [{ nama: "Ceftriaxone", dilanjutkan: true }, { nama: "Furosemid", dilanjutkan: false }],
      alat: [{ nama: "NaCl 0,9%", dilanjutkan: false }],
      pindah: null,
    }, KINI));
    expect(tulisKekurangan(kurang)).toBe("Obat: Furosemid belum diputuskan. Infus dan alat: NaCl 0,9% belum diputuskan. Lembar transfer: Diisi sesudah tujuannya dipilih");
  });
});

describe("siapKeluar", () => {
  it("baru berlaku sesudah dokter menyetujui", () => {
    expect([penilaian(), penilaian({ disetujuiAt: null }), penilaian({ memenuhi: false }), null].map(siapKeluar)).toEqual([true, false, false, false]);
  });
});
