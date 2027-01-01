import { describe, expect, it } from "vitest";
import { masaIntensif } from "@/lib/intensif/masuk";
import { rencanaPada, sasaranPada, type AksiRencana } from "./berlaku";
import { TANPA_SASARAN, type Sasaran } from "./sasaran";

const hari = (tanggal: number, jam = 0) => new Date(Date.UTC(2027, 0, tanggal, jam));
const pindah = (dariKelas: string | null, keKelas: string, selesaiAt: Date) => ({ dariKelas, keKelas, selesaiAt });
const rencana = (pada: Date, mapMin: number | null, aksi: AksiRencana = "Tetapkan"): { pada: Date; aksi: AksiRencana; sasaran: Sasaran } =>
  ({ pada, aksi, sasaran: { ...TANPA_SASARAN, map: mapMin === null ? null : { min: mapMin, maks: null } } });

const KEMBALI = masaIntensif(
  { mulaiAt: hari(1), pindah: [pindah("Kelas_1", "ICU", hari(2)), pindah("ICU", "HCU", hari(3)), pindah("HCU", "Kelas_1", hari(4)), pindah("Kelas_1", "ICU", hari(6))] },
  "ICU",
);

describe("masaIntensif", () => {
  it("pindah antar ruangan intensif tetap satu masa, kembali ke ICU masa baru", () => {
    expect(KEMBALI).toEqual([{ masukAt: hari(2), keluarAt: hari(4) }, { masukAt: hari(6), keluarAt: null }]);
  });

  it("pasien yang belum pernah pindah mengikuti ruangannya sekarang", () => {
    expect(masaIntensif({ mulaiAt: hari(1), pindah: [] }, "ICU")).toEqual([{ masukAt: hari(1), keluarAt: null }]);
    expect(masaIntensif({ mulaiAt: hari(1), pindah: [] }, null)).toEqual([]);
  });
});

describe("rencana yang berlaku", () => {
  it("tetap berlaku saat pindah ke HCU, dan tidak dibawa setelah keluar lalu kembali", () => {
    const semua = [rencana(hari(2, 3), 65)];
    expect(rencanaPada(semua, KEMBALI, hari(3, 5))).toBe(semua[0]);
    expect(rencanaPada(semua, KEMBALI, hari(5))).toBeNull();
    expect(rencanaPada(semua, KEMBALI, hari(7))).toBeNull();
  });
});

describe("sasaran pada jam pengukuran", () => {
  const pada = (waktu: Date, semua = [rencana(hari(2, 3), 65), rencana(hari(2, 9), 75)], oksigen: Parameters<typeof sasaranPada>[0]["oksigen"] = []) =>
    sasaranPada({ rencana: semua, masa: KEMBALI, oksigen }, waktu);

  it("memakai sasaran yang berlaku saat itu, bukan yang terbaru", () => {
    expect(pada(hari(2, 8)).map).toEqual({ min: 65, maks: null });
    expect(pada(hari(2, 9)).map).toEqual({ min: 75, maks: null });
  });

  it("sasaran pertama juga dipakai untuk pengukuran sejak pasien masuk, walaupun jedanya lebih dulu dipercepat", () => {
    expect(pada(hari(2, 1)).map?.min).toBe(65);
    expect(pada(hari(2, 1), [rencana(hari(2, 2), null, "Percepat"), rencana(hari(2, 3), 65)]).map?.min).toBe(65);
    expect(pada(hari(1, 5)).map).toBeNull();
  });

  it("instruksi oksigen didahulukan selama masih berlaku", () => {
    const diisi = { ...rencana(hari(2, 3), 65), sasaran: { ...TANPA_SASARAN, spo2: { min: 92, maks: 96 } } };
    const oksigen = [{ sejakAt: hari(1, 6), sampaiAt: hari(2, 5), rentang: { min: 88, maks: 92 }, diberikan: [] }];
    expect(pada(hari(2, 4), [diisi], oksigen).spo2?.min).toBe(88);
    expect(pada(hari(2, 5), [diisi], oksigen).spo2?.min).toBe(92);
    expect(pada(hari(1, 7), [diisi], oksigen).spo2?.min).toBe(88);
  });

  it("batas atasnya hanya berlaku selama oksigennya diberikan", () => {
    const oksigen = [{ sejakAt: hari(2), sampaiAt: null, rentang: { min: 88, maks: 92 }, diberikan: [{ mulaiAt: hari(2, 2), lepasAt: hari(2, 6) }] }];
    expect([1, 2, 5, 6].map((jam) => pada(hari(2, jam), [], oksigen).spo2)).toEqual([
      { min: 88, maks: null }, { min: 88, maks: 92 }, { min: 88, maks: 92 }, { min: 88, maks: null },
    ]);
  });
});
