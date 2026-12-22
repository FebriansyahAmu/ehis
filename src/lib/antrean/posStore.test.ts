import { beforeEach, describe, expect, it } from "vitest";
import { addLoket, addPos, getPosConfig, namaPosTerpakai, removeLoket, renameLoket, resetPosConfig, setPoliPos, togglePoli } from "./posStore";

beforeEach(() => resetPosConfig());

describe("posStore", () => {
  it("kode loket tidak pernah ganda sesudah ada yang dihapus", () => {
    removeLoket("RJ", "RJ-02");
    addLoket("RJ", "Loket 4");
    expect(getPosConfig("RJ")?.loket.map((l) => l.kode)).toEqual(["RJ-01", "RJ-03", "RJ-04"]);
  });

  it("pos baru membawa loket awal dan poli", () => {
    const pos = addPos("Eksekutif", { loket: 2, poli: ["INT"] });
    expect(getPosConfig(pos.kode)).toMatchObject({ poli: ["INT"], loket: [{ kode: "EKSE-01", nama: "Loket 1" }, { kode: "EKSE-02", nama: "Loket 2" }] });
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
