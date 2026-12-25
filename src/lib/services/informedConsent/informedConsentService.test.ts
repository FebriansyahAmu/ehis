import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { BUTIR_INFORMASI, HUBUNGAN_SENDIRI } from "@/lib/informed-consent/aturanIc";
import type { InformedConsentParsed } from "@/lib/schemas/informedConsent/informedConsent";

const dal = vi.hoisted(() => ({ create: vi.fn(), nextSeq: vi.fn(), findById: vi.fn(), findRingkas: vi.fn() }));
const pastikanDokter = vi.hoisted(() => vi.fn());

vi.mock("@/lib/dal/informedConsent/informedConsentDal", () => dal);
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async () => ({ id: "k1", pasien: { nama: "Ibu Sri", noRm: "1", tanggalLahir: null, gender: "P" } }) }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (kerja: (tx: unknown) => unknown) => kerja("tx") }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({ pastikanDokter }));

import { makeInformedConsentService } from "./informedConsentService";

const service = makeInformedConsentService();
const rina = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const ID = "7f1f2c38-6f0e-4b43-9a57-0a3e3f6f1d11";
const NAMA: Record<string, string> = { d1: "dr. Budi, Sp.B", d2: "dr. Sari" };

const isian = (sebagian: Partial<InformedConsentParsed> = {}): InformedConsentParsed => ({
  tindakan: { nama: "Pasang WSD" },
  dokterPelaksanaId: "d1",
  informasi: BUTIR_INFORMASI.filter((b) => b.wajib).map((b) => ({ kode: b.kode, isi: `Isi ${b.kode}`, dipahami: true })),
  pertanyaanPasien: undefined,
  penanda: { hubungan: HUBUNGAN_SENDIRI, nama: "", alamat: undefined, telepon: undefined },
  penerjemah: null,
  keputusan: "setuju",
  alasanTolak: undefined,
  saksiPetugas: "Ns. Rina",
  saksiPasien: undefined,
  ttd: { penanda: { metode: "draw", data: "data:image/png;base64,ttd" }, saksi: { metode: "draw", data: "data:image/png;base64,saksi" } },
  waktuPersetujuan: "2026-12-20T09:00",
  ...sebagian,
});

const baris = (data: object) => ({ id: ID, createdAt: new Date(), deletedAt: null, sidikIsi: null, ...data });
const kembar = Object.assign(new Error("unik"), { code: "P2002" });

beforeEach(() => {
  vi.clearAllMocks();
  dal.nextSeq.mockResolvedValue(7);
  dal.create.mockImplementation(async (data) => baris(data));
  pastikanDokter.mockImplementation(async (pegawaiId: string) => ({ pegawaiId, nama: NAMA[pegawaiId] }));
});

describe("menyimpan persetujuan", () => {
  it("nama dokter diambil dari data pegawai", async () => {
    const dto = await service.add("k1", isian({ pemberiInformasiId: "d2" }), rina, ID);
    expect(dto).toMatchObject({ namaDokter: "dr. Budi, Sp.B", pemberiInformasi: "dr. Sari", noFormulir: "IC-2612-0007" });
    expect(dal.create.mock.calls[0][0]).toMatchObject({ id: ID, dokterPegawaiId: "d1", pemberiPegawaiId: "d2" });
  });

  it("dokter pelaksana yang juga memberi informasi tidak dicatat dua kali", async () => {
    expect((await service.add("k1", isian({ pemberiInformasiId: "d1" }), rina)).pemberiInformasi).toBeNull();
  });

  it("permintaan yang dikirim ulang mengembalikan formulir yang sudah tersimpan", async () => {
    dal.create.mockRejectedValue(kembar);
    dal.findRingkas.mockResolvedValue(baris({ kunjunganId: "k1", authorUserId: "u1", noFormulir: "IC-2612-0003", waktuPersetujuan: new Date() }));
    expect((await service.add("k1", isian(), rina, ID)).noFormulir).toBe("IC-2612-0003");
  });

  it("id milik petugas lain tidak membuka formulirnya", async () => {
    dal.create.mockRejectedValue(kembar);
    dal.findRingkas.mockResolvedValue(baris({ kunjunganId: "k1", authorUserId: "u2", waktuPersetujuan: new Date() }));
    await expect(service.add("k1", isian(), rina, ID)).rejects.toBe(kembar);
  });
});

describe("keutuhan isi", () => {
  const buka = async (perubahan: object = {}) => {
    await service.add("k1", isian(), rina, ID);
    dal.findById.mockResolvedValue(JSON.parse(JSON.stringify(baris(dal.create.mock.calls[0][0])), (kunci, nilai) =>
      ["waktuPersetujuan", "createdAt", "signedAt"].includes(kunci) && nilai ? new Date(nilai) : nilai));
    dal.findById.mockResolvedValue({ ...(await dal.findById()), ...perubahan });
    return service.getDetail("k1", ID, rina);
  };

  it("sidik isi cocok sesudah dibaca ulang dari database", async () => {
    expect(await buka()).toMatchObject({ isiUtuh: true, sidik: expect.stringMatching(/^[0-9a-f]{64}$/) });
  });

  it.each([
    ["tindakan", { tindakanNama: "Laparotomi" }],
    ["keputusan", { keputusan: "menolak" }],
    ["alamat pemberi persetujuan", { penandaDetail: { alamat: "Jl. Lain 9" } }],
    ["tanda tangan", { signatureData: "data:image/png;base64,lain" }],
    ["tanda tangan saksi", { ttdLain: null }],
  ])("perubahan %s langsung di database terdeteksi", async (_, perubahan) => {
    expect((await buka(perubahan)).isiUtuh).toBe(false);
  });

  it("formulir lama tanpa sidik tidak dianggap berubah", async () => {
    expect(await buka({ sidikIsi: null })).toMatchObject({ isiUtuh: true, sidik: null });
  });
});
