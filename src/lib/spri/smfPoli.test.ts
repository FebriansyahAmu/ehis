import { describe, expect, it } from "vitest";
import { resolvePoliBpjs, spesialistikDokter } from "./smfPoli";

describe("spesialistikDokter", () => {
  it.each([
    ["Anak (Sp.A)", "SpPD", "Anak (Sp.A)"],
    [null, "SpPD", "Penyakit Dalam (Sp.PD)"],
    ["", "SpJP", "Jantung & Pembuluh Darah (Sp.JP)"],
    [null, "Umum", null],
    [null, undefined, null],
  ])("pegawai %s dan profil %s menjadi %s", (spesialistik, spesialisKode, hasil) => {
    expect(spesialistikDokter({ spesialistik, spesialisKode })).toBe(hasil);
  });
});

describe("resolvePoliBpjs", () => {
  it("memberi poli hanya untuk spesialistik yang dikenal", () => {
    expect(resolvePoliBpjs("Anak (Sp.A)")).toEqual({ kode: "ANA", nama: "Anak" });
    expect([null, undefined, "", "Belum dikenal"].map(resolvePoliBpjs)).toEqual([null, null, null, null]);
  });
});
