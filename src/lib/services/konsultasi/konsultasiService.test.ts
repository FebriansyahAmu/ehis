import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db/prisma", () => ({ transaction: (isi: (tx: object) => unknown) => isi({}), db: vi.fn(), prisma: {} }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: vi.fn().mockResolvedValue({ id: "k-1" }) }));
vi.mock("@/lib/dal/cppt/cpptDal", () => ({ create: vi.fn() }));
vi.mock("@/lib/services/actorName", async (asli) => ({ ...(await asli<object>()), resolveActorNama: vi.fn().mockResolvedValue("dr. Jantung") }));
import type { Actor } from "@/lib/auth/actor";
import { KonsultasiCreateInput } from "@/lib/schemas/konsultasi/konsultasi";
import { makeKonsultasiService } from "./konsultasiService";

const JANTUNG = { id: "p-jantung", gelarDepan: "dr.", namaLengkap: "Jantung", gelarBelakang: null, spesialistik: "Jantung & Pembuluh Darah (Sp.JP)", dokter: null };
const aktor = (pegawaiId: string | null, isSuperuser = false) => ({ userId: "u-1", pegawaiId, isSuperuser }) as Actor;

const baris = (patch: object = {}) => ({
  id: "ko-1", kunjunganId: "k-1", urgency: "CITO", smfId: "kardio", smfNama: "Kardiologi", smfSingkatan: "KAR", status: "Terkirim",
  dokterKonsultan: null, ditujuPegawaiId: null, diterimaPegawaiId: null, konsultanPegawaiId: null, dokterPeminta: "dr. ICU", createdAt: new Date(),
  diterimaAt: null, dijawabAt: null, selesaiAt: null,
  kunjungan: { unit: "RawatInap", areaRawat: "Intensif", noKunjungan: "RI-1", pasien: { nama: "Pasien", noRm: "1" } }, ...patch,
});

function bangun(item: object = baris()) {
  const dal = {
    findById: vi.fn().mockResolvedValue(item), listWorklist: vi.fn().mockResolvedValue([item]),
    terima: vi.fn().mockResolvedValue(1), create: vi.fn(async (isi: object) => baris(isi)),
  };
  const spesialistik: Record<string, string | null> = { "p-jantung": JANTUNG.spesialistik, "p-anak": "Anak (Sp.A)", "p-umum": null };
  const cariDokter = vi.fn(async (pegawaiId: string) => (pegawaiId in spesialistik ? { pegawaiId, nama: pegawaiId, spesialistik: spesialistik[pegawaiId] } : null));
  const konsultanDal = { listPenjawab: vi.fn().mockResolvedValue([JANTUNG]) };
  return { dal, svc: makeKonsultasiService({ dal, konsultanDal, cariDokter } as never) };
}

const permintaan = (patch: object = {}) => KonsultasiCreateInput.parse({ urgency: "CITO", smfId: "kardio", situation: "Aritmia", recommendation: "Mohon dinilai", ...patch });

describe("konsultan yang membuka dan menerima", () => {
  beforeEach(() => vi.clearAllMocks());

  it("daftarnya hanya konsultasi SMF dokter itu dan yang ditujukan kepadanya", async () => {
    const { dal, svc } = bangun();
    await expect(svc.listWorklist({}, aktor("p-jantung"))).resolves.toMatchObject([{ bisaMenjawab: true, bisaDibuka: false, area: "Intensif" }]);
    expect(dal.listWorklist).toHaveBeenCalledWith(["Terkirim", "Diterima"], { pegawaiId: "p-jantung", smfIds: ["kardio"] });
  });

  it("petugas yang bukan dokter tidak mendapat daftar, administrator melihat semuanya", async () => {
    const { dal, svc } = bangun();
    await expect(svc.listWorklist({}, aktor("p-perawat"))).resolves.toEqual([]);
    await expect(svc.listWorklist({}, aktor(null))).resolves.toEqual([]);
    expect(dal.listWorklist).not.toHaveBeenCalled();
    await svc.listWorklist({}, aktor(null, true));
    expect(dal.listWorklist).toHaveBeenCalledWith(["Terkirim", "Diterima"], null);
  });

  it("dokter SMF lain tidak bisa membuka maupun menerima", async () => {
    const { dal, svc } = bangun();
    await expect(svc.getById("ko-1", aktor("p-anak"))).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(svc.terima("ko-1", aktor("p-anak"))).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(svc.terima("ko-1", aktor("p-perawat"))).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dal.terima).not.toHaveBeenCalled();
  });

  it("penerimanya dicatat dengan id pegawai, bukan hanya namanya", async () => {
    const { dal, svc } = bangun();
    await svc.terima("ko-1", aktor("p-jantung"));
    expect(dal.terima).toHaveBeenCalledWith("ko-1", { nama: "dr. Jantung", pegawaiId: "p-jantung" });
  });

  it("dokter yang dituju boleh membuka walaupun spesialistiknya lain", async () => {
    const { svc } = bangun(baris({ ditujuPegawaiId: "p-umum" }));
    await expect(svc.getById("ko-1", aktor("p-umum"))).resolves.toMatchObject({ bisaMenjawab: true });
  });
});

describe("permintaan konsultasi", () => {
  it("nama SMF dan dokter ditentukan server", async () => {
    const { dal, svc } = bangun();
    await svc.create("k-1", permintaan({ konsultanPegawaiId: null }), aktor("p-icu"));
    expect(dal.create).toHaveBeenCalledWith(expect.objectContaining({ smfNama: "Kardiologi", smfSingkatan: "KAR", dokterKonsultan: null, ditujuPegawaiId: null }));
  });

  it("menolak SMF tanpa dokter berakun bila tidak ada dokter yang dituju", async () => {
    const { dal, svc } = bangun();
    await expect(svc.create("k-1", permintaan({ smfId: "anak" }), aktor("p-icu"))).rejects.toMatchObject({ details: { fields: { konsultanPegawaiId: expect.stringContaining("Belum ada dokter") } } });
    expect(dal.create).not.toHaveBeenCalled();
  });

  it("menolak dokter yang akunnya tidak bisa menjawab", async () => {
    const { svc } = bangun();
    await expect(svc.create("k-1", permintaan({ konsultanPegawaiId: "0b9c7a52-3f1e-4a55-9d5e-1f6f0c1d2e3a" }), aktor("p-icu"))).rejects.toMatchObject({ details: { fields: { konsultanPegawaiId: expect.any(String) } } });
  });
});
