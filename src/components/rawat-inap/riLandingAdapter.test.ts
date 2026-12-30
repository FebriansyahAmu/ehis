import { describe, expect, it } from "vitest";
import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { buildLookups, toOrder, toPatient } from "./riLandingAdapter";

const L = buildLookups([], []);
const kunjungan = (dpjpNama: string | null) => ({
  id: "k-1", dpjpId: "d-1", dpjpNama, ruanganId: null, kelas: "Kelas_1", waktuKunjungan: "2026-12-30T01:00:00.000Z", penjaminTipe: "Umum",
  pasien: { noRm: "RM-1", nama: "Ani", gender: "P", tanggalLahir: null }, sep: null, selesaiAt: null, areaRawat: "RawatInap",
}) as KunjunganListItemDTO;

describe("pasien di ruangan intensif", () => {
  it("ditandai selama belum selesai", () => {
    const icu: KunjunganListItemDTO = { ...kunjungan(null), kelas: "ICU", areaRawat: "Intensif" };
    expect(toPatient(icu, L).diIntensif).toBe(true);
    expect(toPatient({ ...icu, selesaiAt: "2026-12-31T01:00:00.000Z" }, L).diIntensif).toBe(false);
    expect(toPatient(kunjungan(null), L).diIntensif).toBe(false);
  });
});

describe("DPJP di landing rawat inap", () => {
  it("memakai nama dari server di order masuk dan daftar pasien", () => {
    expect([toOrder, toPatient].map((ke) => ke(kunjungan("dr. Budi, Sp.PD"), L).dpjp)).toEqual(["dr. Budi, Sp.PD", "dr. Budi, Sp.PD"]);
  });

  it("menyebut belum ditetapkan bila kosong", () => {
    expect([toOrder, toPatient].map((ke) => ke(kunjungan(null), L).dpjp)).toEqual(["Belum ditetapkan", "Belum ditetapkan"]);
  });
});
