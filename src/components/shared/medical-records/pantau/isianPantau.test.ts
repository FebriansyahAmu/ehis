import { afterEach, describe, expect, it, vi } from "vitest";
import { daftarDraf } from "@/lib/draf/simpananDraf";
import { keVital, type ObservationDTO } from "@/lib/schemas/observation";
import { DRAF_VITAL, isianKosong } from "../ttv/isianVital";
import {
  camDari, DRAF_PANTAU, gantiSkalaNyeri, isianPantauDari, isianPantauKosong, lanjutkanDrafVital, medanPantauBerubah, memakaiCpot, pantauDari, periksaPantau, pilihAlasanPantau,
  samaIsianPantau, samakanPupilKiri, type IsianPantau,
} from "./isianPantau";

const ubah = (isian: IsianPantau, perubahan: Partial<IsianPantau>): IsianPantau => ({ ...isian, ...perubahan });
const sebagian = (perubahan: Partial<IsianPantau>): IsianPantau => ubah(isianPantauKosong(), { nadi: "96", ...perubahan });

describe("isian lembar pantau", () => {
  it("yang dikosongkan dicatat tidak diukur, tetapi lembar kosong dan GCS yang baru sebagian ditolak", () => {
    expect(periksaPantau(sebagian({}), "dewasa").isi?.tidakDinilai).toMatchObject({ suhu: "Tidak_Diukur", gcsEye: "Tidak_Diukur" });
    expect(periksaPantau(isianPantauKosong(), "dewasa").galat).toEqual({ td: "Isi paling sedikit satu hasil pengukuran" });
    expect(Object.keys(periksaPantau(sebagian({ gcsEye: "4" }), "dewasa").galat ?? {}).toSorted()).toEqual(["gcsMotor", "gcsVerbal"]);
    expect(periksaPantau(sebagian({ tdSistolik: "120" }), "dewasa").galat).toHaveProperty("tdDiastolik");
  });

  it("pengukuran tiap jam cukup sebagian", () => {
    const { galat, isi } = periksaPantau(sebagian({ mapArteri: "72", fio2: "40", rass: "-2" }), "dewasa");
    expect(galat).toBeNull();
    expect(isi).toMatchObject({ nadi: 96, mapArteri: 72, pantau: { fio2: 40, rass: -2, cpot: null, cam: null } });
  });

  it("CVP di bawah nol diterima, angka di luar batas dan huruf disebut di isiannya", () => {
    expect(periksaPantau(sebagian({ cvp: "-3" }), "dewasa").isi?.pantau?.cvp).toBe(-3);
    expect(periksaPantau(sebagian({ fio2: "18", etco2: "3x" }), "dewasa").galat).toEqual({ fio2: "FiO₂ 21 sampai 100", etco2: "EtCO₂ diisi dengan angka" });
  });

  it("ukuran pupil tanpa reaksi ditolak, dan pupil kiri bisa disamakan", () => {
    const tanpaReaksi = sebagian({ ukuranKanan: "3" });
    expect(periksaPantau(tanpaReaksi, "dewasa").galat).toEqual({ pupilKanan: "Pilih reaksi pupilnya" });
    const lengkap = ubah(tanpaReaksi, { reaksiKanan: "Cepat" });
    expect(pantauDari(ubah(lengkap, samakanPupilKiri(lengkap))).pupilKiri).toEqual({ ukuran: 3, reaksi: "Cepat" });
  });

  it("nyeri memakai satu skala saja", () => {
    const angka = ubah(isianPantauKosong(), { skalaNyeri: "4" });
    const cpot = ubah(angka, gantiSkalaNyeri(angka, true));
    expect(memakaiCpot(cpot)).toBe(true);
    expect(cpot.skalaNyeri).toBe("");
    const terisi = sebagian({ ...cpot, cpot: { wajah: 1, gerakan: 1, otot: 1, ventilasi: 0 } });
    expect(periksaPantau(terisi, "dewasa").isi).toMatchObject({ skalaNyeri: null, tidakDinilai: { skalaNyeri: "Dinilai_CPOT" }, pantau: { cpot: { wajah: 1 } } });
    expect(ubah(terisi, gantiSkalaNyeri(terisi, false)).cpot).toEqual({});
    expect(periksaPantau(ubah(terisi, { cpot: { wajah: 1 } }), "dewasa").isi).toBeNull();
  });

  it("langkah CAM-ICU mengikuti RASS, jawaban yang tidak berlaku tidak ikut tersimpan", () => {
    const jawaban = ubah(isianPantauKosong(), { rass: "-1", camBerubah: true, camPerhatian: true, camPikiran: true });
    expect(camDari(jawaban)).toEqual({ berubah: true, perhatian: true, pikiran: null });
    expect(camDari(ubah(jawaban, { rass: "0" }))).toEqual({ berubah: true, perhatian: true, pikiran: true });
    expect(camDari(ubah(jawaban, { camBerubah: false }))).toEqual({ berubah: false, perhatian: null, pikiran: null });
    expect(camDari(ubah(jawaban, { rass: "-4" }))).toBeNull();
  });

  it("alasan RASS mengosongkan nilainya", () => {
    const isian = ubah(isianPantauKosong(), { rass: "-5" });
    expect(ubah(isian, pilihAlasanPantau(isian, "rass", "Pelumpuh_Otot"))).toMatchObject({ rass: "", alasanPantau: { rass: "Pelumpuh_Otot" } });
  });

  it("skala dewasa ditolak untuk anak", () => {
    expect(periksaPantau(sebagian({ rass: "0" }), "anak").galat).toHaveProperty("rass");
  });

  it("koreksi dimulai dari isi catatan lama tanpa dianggap berubah", () => {
    const { isi } = periksaPantau(sebagian({
      tdSistolik: "118", tdDiastolik: "64", mapArteri: "80", irama: "Fibrilasi_Atrium", fio2: "36", fio2Perkiraan: true, rass: "0",
      ukuranKanan: "3", reaksiKanan: "Lambat", camBerubah: true, camPerhatian: true, camPikiran: false,
    }), "dewasa");
    expect(isi).not.toBeNull();
    const baris = { vitalSigns: keVital(isi!), statusKesadaran: isi!.statusKesadaran, tidakDinilai: isi!.tidakDinilai, pantau: isi!.pantau, waktuObservasi: "2027-01-01T03:00:00.000Z" } as ObservationDTO;
    const ulang = isianPantauDari(baris);
    expect(samaIsianPantau(ulang, isianPantauDari(baris))).toBe(true);
    expect(periksaPantau(ulang, "dewasa").isi).toMatchObject({ mapArteri: 80, tidakDinilai: isi!.tidakDinilai, pantau: isi!.pantau });
    expect(ulang.tidakDinilai).toEqual({});
    const gcsSebagian = { ...baris, tidakDinilai: { suhu: "Tidak_Diukur", gcsVerbal: "Terintubasi", gcsMotor: "Tidak_Diukur" } } as ObservationDTO;
    expect(isianPantauDari(gcsSebagian).tidakDinilai).toEqual({ gcsVerbal: "Terintubasi", gcsMotor: "Tidak_Diukur" });
  });

  it("mengubah satu isian menghapus galat isian yang bergantung padanya", () => {
    expect(medanPantauBerubah({ rass: "0" })).toMatchObject({ rass: "0", cam: true });
    expect(medanPantauBerubah({ reaksiKiri: "Cepat" })).toMatchObject({ pupilKiri: true });
  });
});

describe("isian tanda vital dari bangsal", () => {
  afterEach(() => {
    DRAF_PANTAU.buang("k");
    DRAF_VITAL.buang("k");
    vi.unstubAllGlobals();
  });

  it("dilanjutkan di lembar pantau tanpa menimpa isian lembar yang sudah ada", () => {
    vi.stubGlobal("window", { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    const tulisVital = (nadi: string) => DRAF_VITAL.tulis("k", { tab: "t", pemilik: "Joko" }, { dasar: isianKosong(), isian: { ...isianKosong(), nadi } }, 1000);
    tulisVital("88");
    lanjutkanDrafVital(daftarDraf()[0]);
    expect(DRAF_VITAL.baca("k")).toBeNull();
    expect(DRAF_PANTAU.baca("k")).toMatchObject({ pada: 1000, isi: { dasar: isianPantauKosong(), isian: { nadi: "88", irama: null } } });

    tulisVital("90");
    lanjutkanDrafVital(daftarDraf().find(({ kunci }) => kunci === DRAF_VITAL.kunci("k"))!);
    expect(DRAF_PANTAU.baca("k")?.isi.isian.nadi).toBe("88");
    expect(DRAF_VITAL.baca("k")).not.toBeNull();
  });
});
