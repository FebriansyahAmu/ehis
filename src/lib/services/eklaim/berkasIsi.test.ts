import { describe, expect, it } from "vitest";
import { mimeDariIsi, namaBerkasAman } from "./berkasIsi";

const b = (...x: number[]) => Uint8Array.from(x);

describe("mimeDariIsi", () => {
  it("mengenali PDF, JPEG, PNG dari byte awal", () => {
    expect(mimeDariIsi(Buffer.from("%PDF-1.7\n"))?.mime).toBe("application/pdf");
    expect(mimeDariIsi(b(0xff, 0xd8, 0xff, 0xe0))?.ext).toBe("jpg");
    expect(mimeDariIsi(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.mime).toBe("image/png");
  });
  it("menolak isi lain walau bernama .pdf", () => {
    expect(mimeDariIsi(Buffer.from("<html>"))).toBeNull();
    expect(mimeDariIsi(b())).toBeNull();
  });
});

describe("namaBerkasAman", () => {
  it("membuang jalur & karakter berbahaya, ekstensi mengikuti isi", () => {
    expect(namaBerkasAman("C:\\fakepath\\lap op.exe", "pdf")).toBe("lap op.pdf");
    expect(namaBerkasAman("../../a<b>.png", "jpg")).toBe("ab.jpg");
    expect(namaBerkasAman("", "png")).toBe("berkas.png");
  });
});
