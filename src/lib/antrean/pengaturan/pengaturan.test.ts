import { describe, expect, it } from "vitest";
import type { LoketDTO, PoliAntreanDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import { belumDilayani, namaLoketBaru, pemilikHuruf, peringatanLoket, posLayanan, teksDepoPos } from "./pengaturan";

const loket = (huruf: string | null, lain: Partial<LoketDTO> = {}): LoketDTO => ({
  id: `l-${huruf}`, posId: "p-1", nama: `Loket ${huruf}`, huruf, terimaNomor: true, urutan: 0, version: 0, ...lain,
});
const pos = (id: string, lain: Partial<PosDTO> = {}): PosDTO => ({
  id, nama: id, layanan: "Admisi", urutan: 0, kelompokPasienBaru: ["BPJS", "Umum"], poliIds: [], depo: [], loket: [], version: 0, ...lain,
});
const poli = (id: string, aktif = true): PoliAntreanDTO => ({
  id, locationId: id, kode: "INT", kodeBpjs: null, nama: id, aktif, version: 0,
});

const FARMASI = pos("farmasi", { layanan: "Farmasi", kelompokPasienBaru: [], loket: [loket(null, { nama: "Loket farmasi 1", terimaNomor: false })] });

describe("pengaturan antrean", () => {
  it("nama loket baru melompati nama yang sudah dipakai", () => {
    expect(namaLoketBaru({ layanan: "Admisi", loket: [] })).toBe("Loket 1");
    expect(namaLoketBaru({ layanan: "Admisi", loket: [loket("A", { nama: "loket 2" })] })).toBe("Loket 3");
    expect(namaLoketBaru(FARMASI)).toBe("Loket farmasi 2");
  });

  it("menemukan loket lain yang memakai huruf yang sama", () => {
    const daftar = [pos("p-1", { loket: [loket("A")] }), pos("p-2", { loket: [loket("B")] })];
    expect(pemilikHuruf(daftar, "B", "l-A")?.id).toBe("l-B");
    expect(pemilikHuruf(daftar, "A", "l-A")).toBeNull();
    expect(pemilikHuruf(daftar, "C", "l-A")).toBeNull();
  });

  it("memperingatkan kelompok pasien yang tidak punya loket", () => {
    const peringatan = (isi: Partial<PosDTO>) => peringatanLoket([pos("p-1", isi), FARMASI], []);
    expect(peringatan({ loket: [loket("A")] })).toEqual([]);
    expect(peringatan({ loket: [loket("A", { terimaNomor: false })] })).toEqual([
      expect.stringContaining("Tidak ada loket"),
    ]);
    expect(peringatan({ kelompokPasienBaru: ["BPJS"], loket: [loket("A")] })).toEqual([
      expect.stringContaining("pasien baru Umum."),
    ]);
  });

  it("loket farmasi diperiksa sendiri, tidak dihitung sebagai loket pendaftaran", () => {
    const admisi = pos("p-1", { loket: [loket("A")] });
    expect(peringatanLoket([admisi], [])).toEqual([expect.stringContaining("loket farmasi")]);
    expect(peringatanLoket([FARMASI], [])).toEqual([expect.stringContaining("anjungan")]);
    expect(posLayanan([admisi, FARMASI], "Farmasi")).toEqual([FARMASI]);
  });

  it("depo yang tidak dilayani loket farmasi mana pun disebutkan", () => {
    const [RJ, RI] = [{ id: "d-1", kode: "RJ", nama: "Apotek RJ" }, { id: "d-2", kode: "RI", nama: "Apotek RI" }];
    const admisi = pos("p-1", { loket: [loket("A")] });
    const peringatan = (...farmasi: PosDTO[]) => peringatanLoket([admisi, ...farmasi], [RJ, RI]);
    const hanyaRj = { ...FARMASI, depo: [RJ] };
    expect(peringatan(FARMASI)).toEqual([]);
    expect(peringatan(hanyaRj)).toEqual([expect.stringContaining("obat dari Apotek RI,")]);
    expect(peringatan(hanyaRj, FARMASI)).toEqual([]);
    expect(peringatan(hanyaRj, { ...FARMASI, depo: [RI] })).toEqual([]);
    expect(peringatan(hanyaRj, { ...FARMASI, depo: [RI], loket: [] })).toHaveLength(1);
  });

  it("menyebut depo yang dilayani pos farmasi", () => {
    const depo = [{ id: "d-1", kode: "RJ", nama: "Apotek RJ" }, { id: "d-2", kode: "RI", nama: "Apotek RI" }];
    expect(teksDepoPos({ depo: [] })).toContain("semua nomor FA");
    expect(teksDepoPos({ depo })).toContain("Apotek RJ dan Apotek RI");
  });

  it("hanya poli aktif tanpa pos yang disebut belum dilayani", () => {
    const daftar = [pos("p-1", { poliIds: ["int"] })];
    expect(belumDilayani(daftar, poli("int"))).toBe(false);
    expect(belumDilayani(daftar, poli("jan"))).toBe(true);
    expect(belumDilayani(daftar, poli("jan", false))).toBe(false);
  });
});
