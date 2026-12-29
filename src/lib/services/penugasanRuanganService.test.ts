import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db/prisma", () => ({ transaction: vi.fn(), db: vi.fn() }));
import * as dal from "@/lib/dal/penugasanRuanganDal";
import { makePenugasanRuanganService } from "./penugasanRuanganService";

const baris = (spesialistik: string | null, spesialisKode: string | null) => ({
  pegawaiId: "p-1",
  pegawai: { gelarDepan: "dr.", namaLengkap: "Budi", gelarBelakang: null, profesi: "Dokter", spesialistik, dokter: spesialisKode && { spesialisKode } },
  location: { kode: "R-1", nama: "Poli Dalam" },
});

describe("spesialistik di daftar petugas", () => {
  it("memakai data pegawai, lalu kode di profil dokter, sama dengan yang dipakai SPRI", async () => {
    const listDokterPoli = vi.fn().mockResolvedValue([baris("Anak (Sp.A)", "SpPD"), baris(null, "SpPD"), baris(null, null)]);
    const service = makePenugasanRuanganService({ dal: { ...dal, listDokterPoli } });
    const hasil = await service.listKonsultanPoli();
    expect(hasil.map((k) => k.spesialistik)).toEqual(["Anak (Sp.A)", "Penyakit Dalam (Sp.PD)", null]);
  });
});
