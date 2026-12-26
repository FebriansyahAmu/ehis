import { beforeEach, describe, expect, it, vi } from "vitest";
import { susunKamus } from "@/lib/alergi/kenaliAlergen";
import { efekObat } from "@/lib/farmasi/klinis/riwayatEfek";
import { makeRiwayatEfekService } from "./riwayatEfekService";

vi.mock("@/lib/dal/farmasi/klinisDal", () => ({}));
vi.mock("@/lib/dal/alergi/kamusObatDal", () => ({ listObatBernama: vi.fn() }));

const listEfekPasien = vi.fn();
const muatKamus = vi.fn(async () => susunKamus([
  { generik: "Gentamisin", dagang: "Garapon", zat: [{ kode: "91001", nama: "Gentamisin" }] },
  { generik: "Ibuprofen", dagang: "Proris", zat: [{ kode: "91002", nama: "Ibuprofen" }] },
]));
const layanan = makeRiwayatEfekService({ dal: { listEfekPasien }, muatKamus });

const WAKTU = new Date("2026-05-12T02:00:00.000Z");
const efek = (id: string, obat: string, isi: object = {}, perubahan: object = {}) => ({
  id, kunjunganId: "k-lama", jenis: "EfekSamping", obat: [{ resepItemId: null, nama: obat }],
  isi: { waktu: WAKTU.toISOString(), gejala: ["gangguan ginjal"], serius: ["Perlu rawat inap"], alergi: null, kausalitas: "Dapat terjadi", ...isi },
  oleh: "apt. Sari", authorUserId: "u1", createdAt: WAKTU, lanjutan: [], kunjungan: { noKunjungan: "RI-1", unit: "RawatInap", waktuKunjungan: WAKTU }, ...perubahan,
});
const perkembangan = (kausalitas: string | null) => ({ id: "l1", jenis: "Perkembangan", waktu: WAKTU, isi: { kesudahan: "Sembuh", kausalitas }, oleh: "apt. Sari", authorUserId: "u1" });

beforeEach(() => vi.clearAllMocks());

describe("efek samping dari kunjungan lain", () => {
  it("kunjungan ini tidak diulang, dan catatannya tidak bisa dianggap milik pembaca", async () => {
    listEfekPasien.mockResolvedValue([efek("c1", "Gentamisin 80 mg"), efek("c2", "Ibuprofen 400 mg", {}, { kunjunganId: "k-ini" })]);
    const daftar = await layanan.kunjunganLain("pasien", "k-ini");
    expect(daftar).toMatchObject([{ id: "c1", milikSaya: false, kunjungan: { noKunjungan: "RI-1", unit: "RawatInap" } }]);
  });
});

describe("obat yang masih dicurigai", () => {
  it("diresepkan lagi dengan merek lain tetap dikenali", async () => {
    listEfekPasien.mockResolvedValue([efek("c1", "Garapon 80 mg")]);
    const riwayat = await layanan.obatDicurigai("pasien");
    expect(riwayat).toMatchObject([{ obat: "Garapon 80 mg", namaZat: ["Gentamisin"], serius: true, waktu: WAKTU.toISOString() }]);
    expect(efekObat({ nama: "Gentamisin 80 mg/2 ml" }, riwayat)).toMatchObject([{ dasar: "zat" }]);
    expect(efekObat({ nama: "Parasetamol 500 mg" }, riwayat)).toEqual([]);
  });

  it("obat segolongan diberi tahu sebagai segolongan", async () => {
    listEfekPasien.mockResolvedValue([efek("c1", "Ibuprofen 400 mg")]);
    expect(efekObat({ nama: "Ketorolak 30 mg" }, await layanan.obatDicurigai("pasien"))).toMatchObject([{ dasar: "golongan" }]);
  });

  it("yang sudah tercatat sebagai alergi tidak diperingatkan dua kali", async () => {
    listEfekPasien.mockResolvedValue([efek("c1", "Gentamisin", { alergi: "Berat" })]);
    expect(await layanan.obatDicurigai("pasien")).toEqual([]);
    expect(muatKamus).not.toHaveBeenCalled();
  });

  it("penilaian terakhir yang menentukan", async () => {
    listEfekPasien.mockResolvedValue([
      efek("bebas", "Gentamisin", {}, { lanjutan: [perkembangan("Kemungkinan besar tidak"), perkembangan(null)] }),
      efek("dicurigai", "Ibuprofen", { kausalitas: "Kemungkinan besar tidak" }, { lanjutan: [perkembangan("Pasti")] }),
    ]);
    expect((await layanan.obatDicurigai("pasien")).map((e) => e.id)).toEqual(["dicurigai"]);
  });
});
