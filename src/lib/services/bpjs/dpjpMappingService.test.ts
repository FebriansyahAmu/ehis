import { describe, expect, it, vi } from "vitest";

const dal = vi.hoisted(() => ({ listDokterWithMapping: vi.fn() }));
vi.mock("@/lib/dal/bpjs/dpjpDal", () => dal);
vi.mock("@/lib/dal/dokterDal", () => ({ DOKTER_PROFESI: ["Dokter", "Dokter Gigi", "Dokter Spesialis"] }));
vi.mock("@/lib/dal/pegawaiDal", () => ({}));
vi.mock("./referensiDpjp", () => ({}));

import { listBoard, listDpjpTersedia } from "./dpjpMappingService";

const pegawai = {
  namaLengkap: "Budi", gelarDepan: "dr.", gelarBelakang: "Sp.PD", spesialistik: null, profesi: "Dokter Spesialis", isActive: true, deletedAt: null,
};
const baris = (ubahan: object = {}, statusPraktik = "Aktif") => ({
  dokterId: "d-1", pegawaiId: "p-1", spesialisKode: "SpPD", statusPraktik, pegawai: { ...pegawai, ...ubahan }, mapped: { kode: "123", nama: "BUDI" },
});

describe("dokter untuk dipilih", () => {
  it("bernama lengkap dengan gelar dan membawa spesialistik", async () => {
    dal.listDokterWithMapping.mockResolvedValue([baris()]);
    expect(await listDpjpTersedia()).toEqual([{
      dokterId: "d-1", pegawaiId: "p-1", nama: "dr. Budi, Sp.PD", spesialisKode: "SpPD", spesialistik: "Penyakit Dalam (Sp.PD)", aktif: true, kodeBpjs: "123",
    }]);
  });

  it("tidak aktif bila pegawainya nonaktif, dihapus, berganti profesi, atau tidak praktik", async () => {
    dal.listDokterWithMapping.mockResolvedValue([
      baris({ isActive: false }), baris({ deletedAt: new Date() }), baris({ profesi: "Perawat" }), baris({}, "Cuti"),
    ]);
    expect((await listDpjpTersedia()).map((d) => d.aktif)).toEqual([false, false, false, false]);
  });
});

describe("papan pemetaan", () => {
  it("tidak membawa data pegawai lain", async () => {
    dal.listDokterWithMapping.mockResolvedValue([baris()]);
    expect(await listBoard()).toEqual([{ dokterId: "d-1", pegawaiId: "p-1", nama: "Budi", spesialisKode: "SpPD", mapped: { kode: "123", nama: "BUDI" } }]);
  });
});
