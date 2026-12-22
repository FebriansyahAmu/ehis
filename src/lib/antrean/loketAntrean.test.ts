import { describe, expect, it } from "vitest";
import { adaLoket, formatNomor, giliranLoket, hurufKosong, pilihLoket, rapikanHuruf, type KelompokPasien, type PosConfig } from "./loketAntrean";
import type { AntreanRecord, LoketAntrean } from "./types";

const pos = (kode: string, huruf: string, pasienBaru: KelompokPasien[], tutup = ""): PosConfig => ({
  kode, nama: kode, poli: [], pasienBaru,
  loket: [...huruf].map((h, i) => ({ kode: `${kode}-0${i + 1}`, nama: `Loket ${h}`, huruf: h, tutup: tutup.includes(h) })),
});
const POS = [pos("RJ", "ABC", ["Umum"]), pos("BPJS", "DE", ["BPJS"]), pos("PRI", "F", ["Prioritas"])];
const di = (p: string, l: string): LoketAntrean => ({ pos: p, loket: `${p}-0${l}` });

const rec = (nomorAntrean: string, loket: LoketAntrean | undefined, status: AntreanRecord["status"] = "MenungguAdmisi"): AntreanRecord => ({
  kodebooking: nomorAntrean, nomorAntrean, loket, status, tanggal: "", jenisPasien: "Baru", sumber: "Onsite", caraBayar: "Umum",
  pasien: { nama: "" }, poli: "", dokter: "", angkaAntrean: 1, tasks: [], createdAt: 0,
});

describe("nomor struk", () => {
  it("dua angka, tidak terpotong sesudah 99", () => {
    expect([formatNomor("A", 1), formatNomor("B", 12), formatNomor("JAN", 103)]).toEqual(["A-01", "B-12", "JAN-103"]);
  });

  it("huruf baru mengisi yang kosong, lalu AA sesudah Z", () => {
    expect(hurufKosong([])).toBe("A");
    expect(hurufKosong(["A", "C"])).toBe("B");
    const abjad = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    expect(hurufKosong(abjad)).toBe("AA");
    expect(hurufKosong([...abjad, "AA"])).toBe("AB");
  });

  it("ketikan huruf dirapikan", () => {
    expect([rapikanHuruf("a"), rapikanHuruf("1b-c d"), rapikanHuruf("9")]).toEqual(["A", "BC", ""]);
  });
});

describe("pilih loket untuk nomor baru", () => {
  const pilih = (daftar: PosConfig[], k: KelompokPasien, antrean: AntreanRecord[] = []) => pilihLoket(daftar, k, antrean)?.loket.huruf ?? null;

  it("yang antreannya paling pendek; sama panjang → urutan loket", () => {
    expect(pilih(POS, "Umum")).toBe("A");
    expect(pilih(POS, "Umum", [rec("A-01", di("RJ", "1"))])).toBe("B");
    expect(pilih(POS, "Umum", [rec("A-01", di("RJ", "1")), rec("B-01", di("RJ", "2"), "DilayaniAdmisi"), rec("C-01", di("RJ", "3"), "MenungguPoli")])).toBe("C");
  });

  it("mengikuti kelompok pasien", () => {
    expect([pilih(POS, "BPJS"), pilih(POS, "Prioritas")]).toEqual(["D", "F"]);
  });

  it("loket tutup dilewati; pos kelompoknya tutup semua → loket lain, prioritas paling akhir", () => {
    const daftar = [pos("RJ", "ABC", ["Umum"], "A"), pos("BPJS", "DE", ["BPJS"], "DE"), POS[2]];
    expect(pilih(daftar, "Umum")).toBe("B");
    expect(pilih(daftar, "BPJS")).toBe("B");
    expect(pilih([pos("RJ", "A", ["Umum"], "A"), POS[2]], "Umum")).toBe("F");
    expect(pilih([pos("RJ", "A", ["Umum"], "A")], "Umum")).toBeNull();
    expect([adaLoket(daftar), adaLoket(daftar, "BPJS"), adaLoket(daftar, "Prioritas")]).toEqual([true, false, true]);
  });
});

describe("giliran memanggil", () => {
  const a = rec("A-01", di("RJ", "1"));
  const b = rec("B-01", di("RJ", "2"));
  const d = rec("D-01", di("BPJS", "1"));

  it("antrean loket sendiri lebih dulu walau loket lain menunggu lebih lama", () => {
    expect(giliranLoket([d, b, a], di("RJ", "1"), POS)).toEqual({ milik: [a], berikutnya: a, bantu: null });
  });

  it("antrean sendiri kosong → membantu loket lain di pos yang sama saja", () => {
    expect(giliranLoket([d, b], di("RJ", "1"), POS)).toEqual({ milik: [], berikutnya: b, bantu: "Loket B" });
    expect(giliranLoket([d], di("RJ", "1"), POS)).toEqual({ milik: [], berikutnya: null, bantu: null });
  });

  it("nomor yang loketnya dihapus boleh dipanggil loket mana pun", () => {
    const yatim = rec("G-04", di("RJ", "9"));
    expect(giliranLoket([yatim, d], di("BPJS", "1"), POS).milik).toEqual([yatim, d]);
  });
});
