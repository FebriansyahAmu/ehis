import { describe, expect, it } from "vitest";
import { SPESIALISTIK } from "@/lib/pengguna/opsiPegawai";
import { bolehMenjawab, smfDokter } from "./penjawab";
import { SMF_LIST } from "./smf";

const dokter = (spesialistik: string | null, pegawaiId = "p-1") => ({ pegawaiId, spesialistik });

describe("yang boleh menjawab konsultasi", () => {
  it("dokter yang dituju, apa pun spesialistiknya", () => {
    expect(bolehMenjawab(dokter(null), { smfId: "kardio", ditujuPegawaiId: "p-1" })).toBe(true);
    expect(bolehMenjawab(dokter("Anak (Sp.A)"), { smfId: "kardio", ditujuPegawaiId: "p-2" })).toBe(false);
  });

  it("dokter SMF yang sama, walaupun dokter yang dituju orang lain", () => {
    expect(bolehMenjawab(dokter("Jantung & Pembuluh Darah (Sp.JP)"), { smfId: "kardio", ditujuPegawaiId: "p-2" })).toBe(true);
    expect(bolehMenjawab(dokter("Jantung & Pembuluh Darah (Sp.JP)"), { smfId: "ipd", ditujuPegawaiId: null })).toBe(false);
  });

  it("dokter tanpa spesialistik tidak mewakili SMF mana pun", () => {
    expect(smfDokter(dokter(null))).toEqual([]);
    expect(bolehMenjawab(dokter(null), { smfId: "tidak-dikenal", ditujuPegawaiId: null })).toBe(false);
  });

  it("subspesialis bedah dijawab dokter bedah umum", () => {
    expect(smfDokter(dokter("Bedah Umum (Sp.B)"))).toEqual(["bedah", "bedigif", "btkvs"]);
  });

  it("setiap SMF memakai spesialistik yang ada di data pegawai", () => {
    expect(SMF_LIST.filter(({ spesialistik }) => !SPESIALISTIK.includes(spesialistik))).toEqual([]);
  });
});
