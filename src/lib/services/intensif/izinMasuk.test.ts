import { beforeEach, describe, expect, it, vi } from "vitest";

const { listJawaban } = vi.hoisted(() => ({ listJawaban: vi.fn() }));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({ listJawaban }));

import { pastikanDiterimaIntensif } from "./izinMasuk";

const TX = {} as never;
const pindah = { kunjunganId: "k", mutasiId: "m1", dariKelas: "Kelas_1", keKelas: "ICU" };
const jawab = (jawaban: string, mutasiId: string | null = "m1") => ({ kunjunganId: "k", mutasiId, jawaban, alasan: "Bed penuh" });

beforeEach(() => listJawaban.mockReset().mockResolvedValue([]));

describe("pastikanDiterimaIntensif", () => {
  it("menahan pasien sampai ICU menerima permintaan yang sama", async () => {
    await expect(pastikanDiterimaIntensif(pindah, TX)).rejects.toThrow("belum menjawab");
    listJawaban.mockResolvedValue([jawab("Terima", "m0")]);
    await expect(pastikanDiterimaIntensif(pindah, TX)).rejects.toThrow("belum menjawab");
    listJawaban.mockResolvedValue([jawab("Terima")]);
    await expect(pastikanDiterimaIntensif(pindah, TX)).resolves.toBeUndefined();
  });

  it("memakai jawaban yang terakhir dan menyebut alasannya", async () => {
    listJawaban.mockResolvedValue([jawab("Tunda"), jawab("Terima")]);
    await expect(pastikanDiterimaIntensif(pindah, TX)).rejects.toThrow("Bed penuh");
  });

  it("tidak menahan pasien yang keluar atau pindah ke ruangan yang jenisnya sama", async () => {
    await pastikanDiterimaIntensif({ ...pindah, dariKelas: "ICU", keKelas: "Kelas_1" }, TX);
    await pastikanDiterimaIntensif({ ...pindah, dariKelas: "ICU" }, TX);
    expect(listJawaban).not.toHaveBeenCalled();
  });
});
