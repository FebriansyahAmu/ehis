import { describe, expect, it } from "vitest";
import { suratUntuk } from "./kontrol";

const surat = (id: string, poliKontrol: string, dokterId: string | null = "dokter-1") => ({
  id,
  poliKontrol,
  dokterId,
  noReferensi: null,
});

describe("suratUntuk", () => {
  it("dokter yang praktik di dua poli memakai surat poli yang dituju", () => {
    const dua = [surat("jantung", "JAN"), surat("interna", "INT")];
    expect(suratUntuk(dua, { dokterId: "dokter-1", kodeBpjs: "INT" })?.id).toBe("interna");
  });

  it("surat untuk poli atau dokter lain tidak dipakai", () => {
    expect(suratUntuk([surat("jantung", "JAN")], { dokterId: "dokter-1", kodeBpjs: "INT" })).toBeUndefined();
    expect(suratUntuk([surat("jantung", "JAN")], { dokterId: "dokter-2", kodeBpjs: "JAN" })).toBeUndefined();
    expect(suratUntuk([surat("tanpa dokter", "JAN", null)], { dokterId: "dokter-1", kodeBpjs: "JAN" })).toBeUndefined();
  });

  it("kode poli yang belum diisi di salah satu sisi dicocokkan lewat dokternya", () => {
    expect(suratUntuk([surat("umum", "")], { dokterId: "dokter-1", kodeBpjs: "INT" })?.id).toBe("umum");
    expect(suratUntuk([surat("jantung", "JAN")], { dokterId: "dokter-1", kodeBpjs: null })?.id).toBe("jantung");
  });
});
