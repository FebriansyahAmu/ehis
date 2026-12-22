import { beforeEach, describe, expect, it } from "vitest";
import {
  addLoket, addPos, getPosConfig, getPosList, namaPosTerpakai, removeLoket, renameLoket, resetPosConfig, setHurufLoket, setPoliPos, togglePasienBaru, togglePoli,
} from "./posStore";

const huruf = () => getPosList().map((p) => p.loket.map((l) => l.huruf).join(""));

beforeEach(() => resetPosConfig());

describe("posStore", () => {
  it("kode loket tidak pernah ganda sesudah ada yang dihapus", () => {
    removeLoket("RJ", "RJ-02");
    addLoket("RJ", "Loket 4");
    expect(getPosConfig("RJ")?.loket.map((l) => l.kode)).toEqual(["RJ-01", "RJ-03", "RJ-04"]);
  });

  it("pos baru membawa loket awal dan poli", () => {
    expect(getPosConfig(addPos("Eksekutif", { loket: 2, poli: ["INT"] }))).toMatchObject({ poli: ["INT"], loket: [{ kode: "EKSE-01", nama: "Loket 1" }, { kode: "EKSE-02", nama: "Loket 2" }] });
  });

  it("tiap loket punya huruf struk sendiri, lintas pos", () => {
    expect(huruf()).toEqual(["ABC", "DE", "F"]);
    expect(addLoket("RJ", "Loket 4")).toBe("G");
    removeLoket("RJ", "RJ-02");
    addPos("Eksekutif", { loket: 2 });
    expect(huruf()).toEqual(["ACG", "DE", "F", "BH"]);
  });

  it("huruf yang sudah dipakai loket lain bertukar", () => {
    addLoket("RJ", "Loket 4");
    setHurufLoket("RJ", "RJ-04", "D");
    expect(huruf()).toEqual(["ABCD", "GE", "F"]);
    setHurufLoket("BPJS", "BPJS-01", "X");
    expect(huruf()).toEqual(["ABCD", "XE", "F"]);
  });

  it("kelompok pasien baru bisa ditambah dan dilepas", () => {
    togglePasienBaru("RJ", "BPJS");
    togglePasienBaru("RJ", "Umum");
    expect(getPosConfig("RJ")?.pasienBaru).toEqual(["BPJS"]);
  });

  it("nama pos kembar ditolak tanpa membedakan huruf besar", () => {
    expect(namaPosTerpakai(" pendaftaran bpjs ")).toBe(true);
    expect(namaPosTerpakai("Pendaftaran BPJS", "BPJS")).toBe(false);
  });

  it("ganti nama loket & pemetaan poli", () => {
    renameLoket("RJ", "RJ-01", "Loket A");
    expect(getPosConfig("RJ")?.loket[0].nama).toBe("Loket A");
    setPoliPos("RJ", ["INT"]);
    togglePoli("RJ", "BED");
    expect(getPosConfig("RJ")?.poli).toEqual(["INT", "BED"]);
  });
});
