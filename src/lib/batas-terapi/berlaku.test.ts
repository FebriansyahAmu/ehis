import { describe, expect, it } from "vitest";
import { keadaanResusitasi, penetapanAsal, type Perawatan } from "./berlaku";

const jam = (j: number) => new Date(Date.UTC(2027, 0, 1, j));
const baris = (id: string, j: number, status: string, { kunjunganId = "ri", aksi = "Tetapkan" } = {}) => ({ id, kunjunganId, aksi, status, createdAt: jam(j) });
const RANAP: Perawatan = { kunjunganId: "ri", kunjunganIds: ["igd", "ri"], pindahAt: null };

const ringkas = (daftar: ReturnType<typeof baris>[], perawatan: Partial<Perawatan> = {}) => {
  const { berlaku, tinjau, sebelumnya } = keadaanResusitasi(daftar, { ...RANAP, ...perawatan });
  return [berlaku?.id ?? null, tinjau, sebelumnya?.id ?? null];
};

describe("status resusitasi yang berlaku", () => {
  it("belum ada keputusan berarti belum ditetapkan", () => expect(ringkas([])).toEqual([null, null, null]));

  it("keputusan terbaru yang berlaku, juga bila urutannya acak", () => {
    expect(ringkas([baris("a", 1, "TanpaRjp"), baris("c", 3, "Penuh", { aksi: "Cabut" }), baris("b", 2, "Kenyamanan")])).toEqual(["c", null, null]);
  });

  it("keputusan IGD tetap berlaku di rawat inap dan minta ditinjau", () => {
    expect(ringkas([baris("a", 1, "TanpaRjp", { kunjunganId: "igd" })])).toEqual(["a", "PindahUnit", null]);
  });

  it("pindah ruangan sesudah keputusan minta ditinjau, sebelum keputusan tidak", () => {
    expect(ringkas([baris("a", 2, "TanpaRjp")], { pindahAt: jam(3) })).toEqual(["a", "PindahRuangan", null]);
    expect(ringkas([baris("a", 4, "TanpaRjp")], { pindahAt: jam(3) })).toEqual(["a", null, null]);
  });

  it("resusitasi penuh tidak pernah minta ditinjau", () => {
    expect(ringkas([baris("a", 1, "Penuh", { kunjunganId: "igd" })], { pindahAt: jam(3) })).toEqual(["a", null, null]);
  });

  it("isian form lama dan perawatan terdahulu tidak berlaku, hanya diberitahukan", () => {
    expect(ringkas([baris("a", 1, "TanpaRjp", { aksi: "Lama" })])).toEqual([null, null, "a"]);
    expect(ringkas([baris("a", 1, "TanpaRjp", { kunjunganId: "lalu" })])).toEqual([null, null, "a"]);
  });

  it("keputusan terdahulu yang sudah kembali ke resusitasi penuh tidak diberitahukan", () => {
    expect(ringkas([baris("a", 1, "TanpaRjp", { kunjunganId: "lalu" }), baris("b", 2, "Penuh", { kunjunganId: "lalu", aksi: "Cabut" })])).toEqual([null, null, null]);
  });

  it("keputusan perawatan ini mengalahkan yang terdahulu", () => {
    expect(ringkas([baris("lama", 1, "TanpaRjp", { kunjunganId: "lalu" }), baris("kini", 2, "Penuh")])).toEqual(["kini", null, null]);
  });
});

describe("penetapan asal", () => {
  const tetap = baris("tetap", 1, "TanpaRjp");
  const tinjau = baris("tinjau", 2, "TanpaRjp", { aksi: "Tinjau" });

  it("tinjauan ditelusuri ke keputusan yang ditinjaunya", () => {
    expect(penetapanAsal([baris("tinjau-2", 3, "TanpaRjp", { aksi: "Tinjau" }), tinjau, tetap], tinjau).id).toBe("tetap");
  });

  it("penetapan baru tidak ditelusuri ke yang lebih lama", () => {
    expect(penetapanAsal([baris("baru", 3, "Kenyamanan"), tinjau, tetap], baris("baru", 3, "Kenyamanan")).id).toBe("baru");
  });
});
