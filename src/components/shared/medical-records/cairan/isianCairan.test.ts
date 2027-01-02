import { describe, expect, it } from "vitest";
import { buangBaris, cairanKosong, isiAsal, jumlahIsian, milikKategori, periksaCairan, rapikanVolume, samaIsianCairan, sesuaikanAsal, tambahBaris, ubahBaris, type IsianCairan } from "./isianCairan";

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

  it("infus yang berjalan punya baris sendiri, dan hilang saat dikosongkan", () => {
    const asal = { jenis: "Terapi", id: "01a2c810-23ea-74e9-aa4e-f443e806f4c2", hingga: null } as const;
    const sumber = { asal, kategori: "IV", nama: "Ringer Laktat" } as const;
    const awal = [...cairanKosong().baris];
    const terisi = isiAsal(isiAsal(awal, sumber, "400"), sumber, "498");
    expect(terisi.filter(milikKategori("intake", "IV"))).toHaveLength(1);
    expect(periksaCairan({ ...cairanKosong(), baris: terisi }).isi?.isi).toEqual([
      { tipe: "intake", kategori: "IV", volume: 498, asal },
    ]);
    expect(samaIsianCairan({ ...cairanKosong(), baris: terisi }, cairanKosong())).toBe(false);
    expect(isiAsal(terisi, sumber, "")).toEqual(awal);
  });

  it("volume yang sudah diperiksa ulang memakai jam catat terbaru, yang belum tetap ditahan", () => {
    const asal = { jenis: "Terapi", id: "t-1", hingga: null } as const;
    const baris = isiAsal([], { asal, kategori: "IV", nama: "Ringer Laktat" }, "100");
    const terbaru = [{ id: "t-1", hingga: "2027-01-02T02:00:00.000Z" }];
    expect(sesuaikanAsal(baris, {}, terbaru)).toEqual(baris);
    expect(sesuaikanAsal(baris, { "asal-t-1": "Baru saja dicatat" }, terbaru)[0]).toMatchObject({ volume: "100", asal: { ...asal, hingga: terbaru[0].hingga } });
    expect(sesuaikanAsal(baris, { "asal-t-1": "Baru saja dicatat" }, [])).toEqual(baris);
  });

  it("volume hanya angka bulat", () => {
    expect(rapikanVolume("1.000 mL")).toBe("1000");
    expect(rapikanVolume("1234567")).toBe("12345");
  });
});
