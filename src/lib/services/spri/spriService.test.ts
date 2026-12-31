import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  dal: { findById: vi.fn(), findByIdWithKunjungan: vi.fn(), updateFields: vi.fn(), create: vi.fn(), listWorklist: vi.fn() },
  listDitahan: vi.fn(),
  bpjs: { issueSpriRef: vi.fn(), updateSpriRef: vi.fn(), cancelSpriRef: vi.fn() },
  dokter: { cariDpjp: vi.fn(), pastikanDpjp: vi.fn() },
  pasien: { findById: vi.fn() },
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: vi.fn() }));
vi.mock("@/lib/dal/spri/spriDal", () => palsu.dal);
vi.mock("@/lib/dal/bedAllocationDal", () => ({ listDitahanPasien: palsu.listDitahan }));
vi.mock("@/lib/dal/patientDal", () => palsu.pasien);
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async (id: string) => ({ id, patientId: "ps-1" }) }));
vi.mock("@/lib/dal/diagnosa/diagnosaDal", () => ({ listUtamaByKunjunganIds: async () => [] }));
vi.mock("@/lib/services/spri/spriBpjsMock", () => palsu.bpjs);
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Petugas" }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => palsu.dokter);
vi.mock("@/lib/crypto/pii", () => ({ decryptPii: (nilai: string) => `buka:${nilai}` }));

import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";
import { spriService } from "./spriService";

const PELAKU = { userId: "u-1", roles: ["Registrasi"] } as unknown as Actor;
const BUDI = { dpjpNama: "dr. Budi, Sp.PD", dpjpPegawaiId: "p-1", smfSpesialistik: "Penyakit Dalam (Sp.PD)", poliKode: "INT", poliNama: "Penyakit Dalam" };
const SARI = { pegawaiId: "p-2", nama: "dr. Sari, Sp.A", spesialistik: "Anak (Sp.A)" };
const SARI_DI_SPRI = { dpjpNama: "dr. Sari, Sp.A", dpjpPegawaiId: "p-2", smfSpesialistik: "Anak (Sp.A)", poliKode: "ANA", poliNama: "Anak" };
const BARIS = {
  id: "s-1", kunjunganId: "k-1", ...BUDI, noKartu: "", tglRencanaRawat: new Date("2026-12-30"), jenisPerawatan: "Perawatan Biasa",
  indikasi: "Observasi", keterangan: null, noReferensi: "0123R", status: "Terbit", user: "Penerbit", version: 4,
  createdAt: new Date(), riKunjunganId: null, kunjungan: { noKunjungan: "KJ-1", patientId: "p-1", pasien: { noRm: "RM-1", nama: "Ani" } },
};
const ISIAN = { tglRencanaRawat: "2027-01-02", jenisPerawatan: "ICU" as const, indikasi: "Sepsis" };
const ubah = (isi: object) => spriService.editSpri("s-1", { ...ISIAN, version: 4, ...isi }, PELAKU);
const tertulis = () => palsu.dal.updateFields.mock.calls[0]?.[2];

beforeEach(() => {
  vi.resetAllMocks();
  palsu.dal.findById.mockResolvedValue(BARIS);
  palsu.dal.findByIdWithKunjungan.mockResolvedValue(BARIS);
  palsu.dal.updateFields.mockResolvedValue(1);
  palsu.dal.create.mockResolvedValue({ id: "s-1" });
  palsu.bpjs.updateSpriRef.mockResolvedValue({ ok: true });
  palsu.bpjs.issueSpriRef.mockResolvedValue("0123R");
  palsu.pasien.findById.mockResolvedValue({ penjamin: [{ tipe: "BPJS_PBI", nomorEnc: "x" }] });
});

describe("daftar SPRI", () => {
  it("menyebut bed yang masih dipegang pasien dari IGD", async () => {
    palsu.dal.listWorklist.mockResolvedValue([BARIS, { ...BARIS, id: "s-2", kunjunganId: "k-2", kunjungan: { ...BARIS.kunjungan, patientId: "p-2" } }]);
    palsu.listDitahan.mockResolvedValue([{ patientId: "p-1", kunjunganId: "igd-1", bedId: "b-1", bedKode: "ICU-1", ruanganId: "r-1", ruanganNama: "ICU", kelas: "ICU" }]);
    const daftar = await spriService.listWorklist({}, PELAKU);
    expect(daftar.map(({ bed }) => bed)).toEqual([{ bedId: "b-1", bedKode: "ICU-1", ruanganId: "r-1", ruanganNama: "ICU", kelas: "ICU" }, null]);
    expect(palsu.listDitahan).toHaveBeenCalledWith(["p-1", "p-2"]);
  });
});

describe("editSpri", () => {
  it("menurunkan nama, spesialistik, dan poli dari dokter yang baru, juga yang dikirim ke BPJS", async () => {
    palsu.dokter.pastikanDpjp.mockResolvedValue(SARI);
    await ubah({ dpjpPegawaiId: "p-2" });
    expect(tertulis()).toMatchObject(SARI_DI_SPRI);
    expect(palsu.bpjs.updateSpriRef).toHaveBeenCalledWith(expect.objectContaining({ dpjpPegawaiId: "p-2", poliKontrol: "ANA", tglRencanaKontrol: "2027-01-02" }));
  });

  it("menolak id yang bukan dokter aktif sebelum BPJS dipanggil", async () => {
    palsu.dokter.pastikanDpjp.mockRejectedValue(Errors.validation("bukan dokter"));
    await expect(ubah({ dpjpPegawaiId: "d-2" })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(palsu.bpjs.updateSpriRef).not.toHaveBeenCalled();
    expect(palsu.dal.updateFields).not.toHaveBeenCalled();
  });

  it("mempertahankan dokter lama yang sudah tidak aktif bila tidak diganti", async () => {
    palsu.dokter.cariDpjp.mockResolvedValue(null);
    await ubah({ dpjpPegawaiId: "p-1" });
    expect(tertulis()).toMatchObject(BUDI);
  });

  it("memperbarui poli dokter yang sama dari data terbarunya", async () => {
    palsu.dokter.cariDpjp.mockResolvedValue({ ...SARI, pegawaiId: "p-1" });
    await ubah({ dpjpPegawaiId: "p-1" });
    expect(tertulis()).toMatchObject({ dpjpPegawaiId: "p-1", poliKode: "ANA" });
  });

  it("tidak mengubah dokter bila idnya tidak dikirim", async () => {
    await ubah({});
    expect(tertulis()).toMatchObject(BUDI);
    expect(palsu.dokter.cariDpjp).not.toHaveBeenCalled();
  });

  it("tidak mengirim ke BPJS bila SPRI sudah diubah petugas lain", async () => {
    await expect(ubah({ version: 3 })).rejects.toMatchObject({ code: "CONFLICT_VERSION" });
    expect(palsu.bpjs.updateSpriRef).not.toHaveBeenCalled();
  });

  it("penolakan BPJS disebut apa adanya dan tidak mengubah SPRI", async () => {
    palsu.dokter.cariDpjp.mockResolvedValue(null);
    palsu.bpjs.updateSpriRef.mockResolvedValue({ ok: false, error: { code: "201", message: "Tanggal tidak valid" } });
    await expect(ubah({ dpjpPegawaiId: "p-1" })).rejects.toThrow("BPJS menolak permintaan ini (201): Tanggal tidak valid");
    expect(palsu.dal.updateFields).not.toHaveBeenCalled();
  });
});

describe("create", () => {
  const baru = { ...ISIAN, kunjunganId: "k-1", noKartu: "0001•••7890", dpjpNama: "Nama dari layar" };

  it("menurunkan data dokter dan nomor kartu di server", async () => {
    palsu.dokter.pastikanDpjp.mockResolvedValue(SARI);
    await spriService.create({ ...baru, dpjpPegawaiId: "p-2" }, PELAKU);
    expect(palsu.dal.create.mock.calls[0][0]).toMatchObject({ ...SARI_DI_SPRI, noKartu: "buka:x", status: "Terbit", noReferensi: "0123R" });
  });

  it("menyimpan nama saja bila dokternya tidak dipilih dari data, dan menunggu referensi bila BPJS gagal", async () => {
    palsu.bpjs.issueSpriRef.mockResolvedValue(null);
    await spriService.create(baru, PELAKU);
    expect(palsu.dal.create.mock.calls[0][0]).toMatchObject({ dpjpNama: "Nama dari layar", dpjpPegawaiId: null, poliKode: null, status: "MenungguRef" });
  });
});
