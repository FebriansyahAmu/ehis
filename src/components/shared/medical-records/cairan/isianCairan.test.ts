import { describe, expect, it } from "vitest";
import { buangBaris, cairanKosong, jumlahIsian, periksaCairan, rapikanVolume, samaIsianCairan, tambahBaris, ubahBaris, type IsianCairan } from "./isianCairan";

const isi = (volume: Record<string, string>, lain: Partial<IsianCairan> = {}): IsianCairan => ({
  ...cairanKosong(), ...lain, baris: Object.entries(volume).reduce((baris, [id, nilai]) => ubahBaris(baris, id, { volume: nilai }), [...cairanKosong().baris]),
});

describe("isian cairan", () => {
  it("yang dikosongkan dilewati, yang terisi dikirim bersama", () => {
    const { isi: kirim } = periksaCairan(isi({ "intake-IV": "500", "output-Urine": "0" }, { waktu: "2027-01-02T10:00", catatan: " lancar " }));
    expect(kirim).toEqual({
      waktu: "2027-01-02T10:00", catatan: "lancar",
      isi: [{ tipe: "intake", kategori: "IV", subKategori: "", volume: 500 }, { tipe: "output", kategori: "Urine", subKategori: "", volume: 0 }],
    });
  });

  it("galatnya menunjuk isian yang salah", () => {
    expect(periksaCairan(cairanKosong())).toEqual({ galat: { "intake-Oral": "Isi paling sedikit satu volume" }, isi: null });
    expect(periksaCairan(isi({ "intake-IV": "0", "intake-NGT": "50000" })).galat).toEqual({ "intake-IV": "Kosongkan bila tidak ada", "intake-NGT": "Volume tidak wajar" });
    const tanpaVolume = isi({ "output-Urine": "200" });
    expect(periksaCairan({ ...tanpaVolume, baris: ubahBaris(tanpaVolume.baris, "intake-IV", { jenis: "Ringer laktat" }) })).toEqual({
      galat: { "intake-IV": "Isi volumenya, atau kosongkan jenisnya" }, isi: null,
    });
  });

  it("satu kategori bisa berbaris dua, tepat sesudah baris lamanya", () => {
    const { baris } = cairanKosong();
    const ditambah = tambahBaris(baris, { tipe: "intake", kategori: "IV" });
    expect(ditambah.map(({ kategori }) => kategori).slice(0, 4)).toEqual(["Oral", "IV", "IV", "NGT"]);
    expect(buangBaris(ditambah, ditambah[2].id)).toEqual(baris);
  });

  it("jumlah dan perubahannya hanya dari yang terisi", () => {
    const kini = isi({ "intake-IV": "500", "intake-Oral": "200", "output-Urine": "300" });
    expect([jumlahIsian(kini.baris, "intake"), jumlahIsian(kini.baris, "output")]).toEqual([700, 300]);
    expect(samaIsianCairan({ ...cairanKosong(), waktu: "2027-01-02T10:00", baris: tambahBaris(cairanKosong().baris, { tipe: "intake", kategori: "IV" }) }, cairanKosong())).toBe(true);
    expect(samaIsianCairan(kini, cairanKosong())).toBe(false);
  });

  it("volume hanya angka bulat", () => {
    expect(rapikanVolume("1.000 mL")).toBe("1000");
    expect(rapikanVolume("1234567")).toBe("12345");
  });
});
