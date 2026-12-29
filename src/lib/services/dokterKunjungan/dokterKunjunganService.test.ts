import { describe, expect, it, vi } from "vitest";

const dal = vi.hoisted(() => ({ listAktif: vi.fn(), findAktif: vi.fn() }));
vi.mock("@/lib/dal/dokterKunjungan/dokterKunjunganDal", () => dal);
vi.mock("@/lib/dal/pegawaiDal", () => ({}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k1", dpjpId: "dokter-budi", ruanganId: "r1" }) }));

import { listDokterKunjungan, pastikanDokter, pastikanDpjp } from "./dokterKunjunganService";

const pegawai = (id: string, dokterId: string | null, ruangan: string[]) => ({
  id, namaLengkap: id, gelarDepan: "dr.", gelarBelakang: null, spesialistik: null,
  dokter: dokterId && { id: dokterId }, penugasanRuangan: ruangan.map((locationId) => ({ locationId })),
});

describe("listDokterKunjungan", () => {
  it("menandai DPJP dan dokter yang bertugas di ruangan pasien", async () => {
    dal.listAktif.mockResolvedValue([
      pegawai("Budi", "dokter-budi", []), pegawai("Sari", "dokter-sari", ["r2", "r1"]), pegawai("Tono", null, ["r2"]),
    ]);
    const hasil = await listDokterKunjungan("k1");
    expect(hasil.map((d) => [d.pegawaiId, d.dpjp, d.diRuangan])).toEqual([
      ["Budi", true, false], ["Sari", false, true], ["Tono", false, false],
    ]);
  });
});

describe("pastikanDokter", () => {
  it("mengambil nama dari data pegawai", async () => {
    dal.findAktif.mockResolvedValue(pegawai("Budi", "dokter-budi", []));
    const dokter = await pastikanDokter("Budi", "Dokter pelaksana", "dokter");
    expect(dokter.pegawaiId).toBe("Budi");
    expect(dokter.nama).toContain("dr. Budi");
  });

  it("menolak yang bukan dokter aktif, di isian yang salah", async () => {
    dal.findAktif.mockResolvedValue(null);
    await expect(pastikanDokter("p9", "Pemberi informasi", "pemberi")).rejects.toMatchObject({
      code: "VALIDATION", details: { fields: { pemberi: expect.stringContaining("Pemberi informasi") } },
    });
  });
});

describe("pastikanDpjp", () => {
  const spesialis = (spesialistik: string | null, spesialisKode: string) => ({
    ...pegawai("Budi", null, []), spesialistik, dokter: { spesialisKode },
  });

  it("membawa spesialistik dari data pegawai, atau dari profil dokter bila kosong", async () => {
    dal.findAktif.mockResolvedValueOnce(spesialis("Anak (Sp.A)", "Umum")).mockResolvedValueOnce(spesialis(null, "SpPD"));
    expect((await pastikanDpjp("Budi", "dpjp")).spesialistik).toBe("Anak (Sp.A)");
    expect((await pastikanDpjp("Budi", "dpjp")).spesialistik).toBe("Penyakit Dalam (Sp.PD)");
  });

  it("menolak yang bukan dokter aktif", async () => {
    dal.findAktif.mockResolvedValue(null);
    await expect(pastikanDpjp("p9", "dpjp")).rejects.toMatchObject({ code: "VALIDATION", details: { fields: { dpjp: expect.stringContaining("DPJP") } } });
  });
});
