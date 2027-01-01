import { describe, expect, it } from "vitest";
import type { PertemuanDTO } from "@/lib/schemas/batasTerapi/pertemuan";
import { jadwalBerikutnya } from "./isianPertemuan";

const KINI = Date.parse("2027-01-02T03:00:00Z");
const pertemuan = (waktu: string, berikutnyaAt: string | null): PertemuanDTO => ({
  id: waktu, waktu, peserta: "", informasi: "", pertanyaan: null, keputusan: null, berikutnyaAt, oleh: "", bisaDihapus: false,
});

describe("jadwal pertemuan berikutnya", () => {
  it("diambil dari pertemuan terakhir, bukan yang terakhir dicatat", () => {
    const daftar = [pertemuan("2026-12-30T03:00:00Z", "2026-12-31T03:00:00Z"), pertemuan("2027-01-01T03:00:00Z", "2027-01-03T03:00:00Z")];
    expect(jadwalBerikutnya(daftar, KINI)).toEqual({ pada: "2027-01-03T03:00:00Z", lewat: false });
  });

  it("ditandai lewat bila belum ada pertemuan baru", () => {
    expect(jadwalBerikutnya([pertemuan("2027-01-01T03:00:00Z", "2027-01-02T01:00:00Z")], KINI)?.lewat).toBe(true);
  });

  it("kosong bila pertemuan terakhir tidak menjadwalkan", () => {
    expect(jadwalBerikutnya([pertemuan("2027-01-01T03:00:00Z", null)], KINI)).toBeNull();
  });
});
