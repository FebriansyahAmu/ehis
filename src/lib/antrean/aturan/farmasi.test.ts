import { describe, expect, it } from "vitest";
import { keadaanResep } from "./farmasi";

describe("keadaanResep", () => {
  it.each([
    [[], "tanpa"],
    [["Dibatalkan"], "tanpa"],
    [["Menunggu"], "menunggu"],
    [["Dikembalikan"], "menunggu"],
    [["Menunggu", "Ditelaah"], "disiapkan"],
    [["Selesai", "Menunggu"], "menunggu"],
    [["Selesai", "Dibatalkan"], "selesai"],
    [["Selesai", "Dikembalikan"], "selesai"],
  ])("%j → %s", (status, keadaan) => {
    expect(keadaanResep(status)).toBe(keadaan);
  });
});
