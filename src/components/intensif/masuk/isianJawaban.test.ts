import { describe, expect, it } from "vitest";
import type { BedPilihanDTO, PermintaanStateDTO } from "@/lib/schemas/intensif/permintaan";
import { isiJawaban, JAWABAN_KOSONG, periksaIsian, turunkanJawaban, type IsianJawaban } from "./isianJawaban";

const bed = (id: string, state: BedPilihanDTO["state"]): BedPilihanDTO => ({ id, kode: id, nama: id, state });
const napas = { id: "napas", kelompok: "Napas" as const, teks: "Laju napas", batas: null, data: null, usulan: "terpenuhi" as const };

function keadaan({ status = "Berlaku", beds = [bed("b1", "available")], dokter = false, bedId = null }: {
  status?: "Berlaku" | "Draf" | null; beds?: BedPilihanDTO[]; dokter?: boolean; bedId?: string | null;
} = {}): PermintaanStateDTO {
  return {
    permintaan: {
      cara: "pindah", mutasiId: "m1", jenis: "ICU", ruanganNama: "ICU", asal: "Melati", diagnosa: null, alasan: null, catatan: null, dimintaOleh: null, dimintaAt: "",
      lembarTransfer: null, noSep: null, bedId, bed: beds,
    },
    bahan: status && { kriteria: { id: "k", status, pengesahan: null }, masuk: [napas], keluar: [], sidik: "s" },
    dokterSendiri: dokter ? { pegawaiId: "p", nama: "dr. Hendra" } : null,
    jawaban: null,
    dokter: [],
  };
}
const isian = (isi: Partial<IsianJawaban> = {}): IsianJawaban => ({ ...JAWABAN_KOSONG, ...isi });
const galat = (isi: Partial<IsianJawaban>, state = keadaan({ dokter: true })) => Object.keys(periksaIsian(isian(isi), state));

describe("isian jawaban ICU", () => {
  it("menilai kriteria yang berlaku saat menerima, tetapi tidak saat menunda atau menolak", () => {
    const menilai = (isi: Partial<IsianJawaban>, status: "Berlaku" | "Draf" | null = "Berlaku") => turunkanJawaban(isian(isi), keadaan({ status })).menilai;
    expect([menilai({}), menilai({ jawaban: "Terima" }), menilai({ jawaban: "Tunda" }), menilai({ jawaban: "Tolak" })]).toEqual([true, true, false, false]);
    expect([menilai({ jawaban: "Terima" }, "Draf"), menilai({ jawaban: "Terima" }, null)]).toEqual([false, false]);
    expect(menilai({ jawaban: "Tolak", nilaiKriteria: true })).toBe(true);
  });

  it("menerima tanpa menilai kriteria yang berlaku dicatat darurat dan dianggap sudah tiba", () => {
    const darurat = turunkanJawaban(isian({ jawaban: "Terima", nilaiKriteria: false }), keadaan());
    expect(darurat).toMatchObject({ darurat: true, sudahTiba: true, perluPrioritas: false });
    expect(turunkanJawaban(isian({ jawaban: "Terima" }), keadaan({ status: "Draf" }))).toMatchObject({ darurat: false, sudahTiba: false });
  });

  it("menahan simpan sampai isiannya lengkap", () => {
    expect(galat({})).toEqual(["jawaban"]);
    expect(galat({ jawaban: "Terima" })).toEqual(["prioritas", "bedId"]);
    expect(galat({ jawaban: "Terima", prioritas: 1, bedId: "b1" })).toEqual([]);
    expect(galat({ jawaban: "Tunda" })).toEqual(["alasan"]);
    expect(galat({ jawaban: "Tunda", alasan: "Bed penuh" }, keadaan())).toEqual(["dokterPegawaiId"]);
  });

  it("bed yang sudah dipesan langsung terpilih, dan pasien darurat boleh masuk tanpa bed", () => {
    const dipesan = keadaan({ dokter: true, beds: [bed("b1", "occupied"), bed("b2", "target")], bedId: "b2" });
    expect(turunkanJawaban(isian({ jawaban: "Terima" }), dipesan)).toMatchObject({ bedId: "b2", bed: [{ id: "b2" }] });
    const penuh = keadaan({ dokter: true, beds: [bed("b1", "occupied")] });
    expect(galat({ jawaban: "Terima", prioritas: 1 }, penuh)).toEqual(["bedId"]);
    expect(galat({ jawaban: "Terima", nilaiKriteria: false }, penuh)).toEqual([]);
  });

  it("bed yang keburu dipakai pasien lain tidak ikut terkirim", () => {
    const state = keadaan({ dokter: true, beds: [bed("b1", "occupied"), bed("b2", "available")] });
    expect(turunkanJawaban(isian({ jawaban: "Terima", bedId: "b1" }), state).bedId).toBeNull();
    expect(galat({ jawaban: "Terima", prioritas: 1, bedId: "b1" }, state)).toEqual(["bedId"]);
  });

  it("hanya mengirim isian yang berlaku untuk jawabannya", () => {
    const lengkap = isian({ jawaban: "Tolak", nilaiKriteria: false, prioritas: 2, alasan: " Cukup di bangsal ", bedId: "b1", dokter: { pegawaiId: "p", nama: "" } });
    expect(isiJawaban(lengkap, keadaan(), "Tolak")).toEqual({
      mutasiId: "m1", jawabanSebelumnya: null, jawaban: "Tolak", nilaiKriteria: false, sidik: null, terpenuhi: [], prioritas: null, alasan: "Cukup di bangsal", dokterPegawaiId: "p", bedId: null,
    });
    expect(isiJawaban(isian({ jawaban: "Terima", prioritas: 1, bedId: "b1" }), keadaan({ dokter: true }), "Terima")).toMatchObject({
      nilaiKriteria: true, sidik: "s", terpenuhi: ["napas"], prioritas: 1, alasan: "", dokterPegawaiId: null, bedId: "b1",
    });
  });
});
