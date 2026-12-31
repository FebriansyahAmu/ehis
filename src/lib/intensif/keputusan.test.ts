import { describe, expect, it } from "vitest";
import { ALASAN_STOP, galatKeputusan, type IsiKeputusan } from "./keputusan";

const galat = (isi: Partial<IsiKeputusan>) => galatKeputusan({ keputusan: null, alasan: null, catatan: "", ...isi });

describe("galatKeputusan", () => {
  it("meminta keputusan untuk setiap obat", () => {
    expect(galat({})).toBe("Pilih lanjut, tunda, atau berhenti");
    expect(galat({ keputusan: "Lanjut" })).toBeNull();
  });

  it("meminta alasan saat obat ditunda atau berhenti", () => {
    expect(galat({ keputusan: "Tunda", catatan: "  " })).toBe("Tulis alasannya dan kapan dinilai lagi");
    expect(galat({ keputusan: "Tunda", catatan: "Kreatinin naik, nilai lagi besok" })).toBeNull();
    expect(galat({ keputusan: "Stop" })).toBe("Pilih alasan berhenti");
    expect(galat({ keputusan: "Stop", alasan: "TerapiSelesai" })).toBeNull();
    expect(galat({ keputusan: "Stop", alasan: "Lainnya" })).toBe("Tulis alasan berhentinya");
  });

  it("tidak menawarkan alasan ditunda untuk obat yang berhenti", () => {
    expect(ALASAN_STOP).not.toContain("Ditunda");
  });
});
