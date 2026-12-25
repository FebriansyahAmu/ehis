import { describe, expect, it } from "vitest";
import { kunciParameter, nilaiSebelumnya, susunTren, type NilaiTren, type OrderTren } from "./trenHasil";

const nilai = (p: Partial<NilaiTren>): NilaiTren => ({
  kodeTes: "LAB-001", nama: "Hemoglobin", kategori: "Hematologi",
  nilai: "12", satuan: "g/dL", rujukanStr: "12 – 16", nilaiMin: 12, nilaiMax: 16, flag: "N", ...p,
});

const order = (id: string, waktu: string, baris: NilaiTren[], divalidasi = true): OrderTren => ({
  id, noOrder: `KJ-${id}`, waktu, divalidasi, nilai: baris,
});

const ORDERS = [
  order("c", "2026-12-03T00:00:00.000Z", [nilai({ nilai: "9,8", flag: "L" })], false),
  order("a", "2026-12-01T00:00:00.000Z", [nilai({ nilai: "13", rujukanStr: "11 – 15" }), nilai({ kodeTes: "LAB-002", nama: "Kalium (K)", nilai: "4" })]),
  order("b", "2026-12-02T00:00:00.000Z", [nilai({ kodeTes: "LAB-002", nama: "Kalium (K)", nilai: " " })]),
];

describe("susunTren", () => {
  it("mengurutkan per waktu, melewati nilai kosong, dan memakai rujukan terbaru", () => {
    const [hb, kalium] = susunTren(ORDERS);
    expect(hb.titik.map((t) => [t.labOrderId, t.nilai, t.divalidasi])).toEqual([["a", "13", true], ["c", "9,8", false]]);
    expect(hb.rujukan).toBe("12 – 16");
    expect(kalium.titik).toHaveLength(1);
  });
});

describe("nilaiSebelumnya", () => {
  it("mencari ke order lama yang memuat parameternya, bukan hanya order terakhir", () => {
    const tren = { labOrderId: "c", waktu: "2026-12-03T00:00:00.000Z", parameter: susunTren(ORDERS) };
    expect(nilaiSebelumnya(tren).get(kunciParameter("LAB-001", "Hemoglobin "))).toEqual({ nilai: "13", waktu: "2026-12-01T00:00:00.000Z", noOrder: "KJ-a" });
    expect(nilaiSebelumnya(tren).get(kunciParameter("LAB-002", "kalium (k)"))?.nilai).toBe("4");
  });

  it("tidak memakai hasil sesudah order yang dibuka", () => {
    const tren = { labOrderId: "a", waktu: "2026-12-01T00:00:00.000Z", parameter: susunTren(ORDERS) };
    expect(nilaiSebelumnya(tren).size).toBe(0);
  });
});
