import { describe, expect, it } from "vitest";
import type { LoketDTO, PoliAntreanDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import { belumDilayani, namaLoketBaru, pemilikHuruf, peringatanLoket } from "./pengaturan";

const loket = (huruf: string, lain: Partial<LoketDTO> = {}): LoketDTO => ({
  id: `l-${huruf}`, posId: "p-1", nama: `Loket ${huruf}`, huruf, terimaNomor: true, urutan: 0, version: 0, ...lain,
});
const pos = (id: string, lain: Partial<PosDTO> = {}): PosDTO => ({
  id, nama: id, urutan: 0, kelompokPasienBaru: ["BPJS", "Umum"], poliIds: [], loket: [], version: 0, ...lain,
});
const poli = (id: string, aktif = true): PoliAntreanDTO => ({
  id, locationId: id, kode: "INT", kodeBpjs: null, nama: id, aktif, version: 0,
});

describe("pengaturan antrean", () => {
  it("nama loket baru melompati nama yang sudah dipakai", () => {
    expect(namaLoketBaru([])).toBe("Loket 1");
    expect(namaLoketBaru([loket("A", { nama: "loket 2" })])).toBe("Loket 3");
  });

  it("menemukan loket lain yang memakai huruf yang sama", () => {
    const daftar = [pos("p-1", { loket: [loket("A")] }), pos("p-2", { loket: [loket("B")] })];
    expect(pemilikHuruf(daftar, "B", "l-A")?.id).toBe("l-B");
    expect(pemilikHuruf(daftar, "A", "l-A")).toBeNull();
    expect(pemilikHuruf(daftar, "C", "l-A")).toBeNull();
  });

  it("memperingatkan kelompok pasien yang tidak punya loket", () => {
    expect(peringatanLoket([pos("p-1", { loket: [loket("A")] })])).toBeNull();
    expect(peringatanLoket([pos("p-1", { loket: [loket("A", { terimaNomor: false })] })])).toContain("Tidak ada loket");
    expect(peringatanLoket([pos("p-1", { kelompokPasienBaru: ["BPJS"], loket: [loket("A")] })])).toContain(
      "pasien baru Umum.",
    );
  });

  it("hanya poli aktif tanpa pos yang disebut belum dilayani", () => {
    const daftar = [pos("p-1", { poliIds: ["int"] })];
    expect(belumDilayani(daftar, poli("int"))).toBe(false);
    expect(belumDilayani(daftar, poli("jan"))).toBe(true);
    expect(belumDilayani(daftar, poli("jan", false))).toBe(false);
  });
});
