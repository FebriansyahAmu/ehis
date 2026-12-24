import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findById: vi.fn(),
  listMilikPasien: vi.fn(),
  kunciPasien: vi.fn(),
  nomorBerikut: vi.fn(),
  hitungDiLoket: vi.fn(),
  hitungDiDepan: vi.fn(),
  findPasien: vi.fn(),
  findPasienById: vi.fn(),
  listSuratKontrol: vi.fn(),
  listPoliAktif: vi.fn(),
  listCalonLoket: vi.fn(),
  findPoliByLokasi: vi.fn(),
  listLoketDibuka: vi.fn(),
  findSlot: vi.fn(),
  slotHariIni: vi.fn(),
  terpakaiPerSlot: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/crypto/pii", () => ({ hashPii: (s: string) => s }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({
  findById: palsu.findById,
  listMilikPasien: palsu.listMilikPasien,
  kunciPasien: palsu.kunciPasien,
  nomorBerikut: palsu.nomorBerikut,
  hitungDiLoket: palsu.hitungDiLoket,
  hitungDiDepan: palsu.hitungDiDepan,
}));
vi.mock("@/lib/dal/antrean/identitasDal", () => ({
  findPasien: palsu.findPasien,
  findPasienById: palsu.findPasienById,
  listSuratKontrol: palsu.listSuratKontrol,
}));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({
  listPoliAktif: palsu.listPoliAktif,
  listCalonLoket: palsu.listCalonLoket,
  findPoliByLokasi: palsu.findPoliByLokasi,
}));
vi.mock("@/lib/dal/antrean/sesiLoketDal", () => ({ listLoketDibuka: palsu.listLoketDibuka }));
vi.mock("@/lib/dal/kunjunganDal", () => ({}));
vi.mock("@/lib/dal/master/jadwalDokterDal", () => ({ findSlot: palsu.findSlot }));
vi.mock("@/lib/services/kunjunganService", () => ({ kunjunganService: {} }));
vi.mock("./batasAnjungan", () => ({ batasiAkun: vi.fn(), batasiIdentitas: vi.fn() }));
vi.mock("./mesinAntrean", () => ({ mesinAntrean: {} }));
vi.mock("./pelaku", () => ({ pelakuDari: async () => ({ nama: "Anjungan 1", userId: "u-1" }) }));
vi.mock("./slotHariIni", () => ({ slotHariIni: palsu.slotHariIni, terpakaiPerSlot: palsu.terpakaiPerSlot }));
vi.mock("./tiketMapper", () => ({ toTiketDTO: (a: object, diDepan: number | null) => ({ ...a, diDepan }) }));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import type { CaraBayar } from "@/lib/schemas/antrean/nilai";
import { makeAnjunganService } from "./anjunganService";
import type { MesinAntrean } from "./mesinAntrean";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const TANGGAL = new Date("2026-12-23T00:00:00.000Z");
const ACTOR = { userId: "u-1" } as Actor;
const IDENTITAS = { jenis: "noRm", nomor: "26120001", tanggalLahir: "1960-05-01" } as const;
const PASIEN = {
  id: "p-1",
  nama: "Budi Santoso",
  tanggalLahir: new Date("1960-05-01T00:00:00.000Z"),
  dataLengkap: true,
  penjamin: [{ tipe: "BPJS_PBI", isPrimer: true }],
};
const SLOT = {
  id: "slot-1",
  hari: 3,
  jamMulai: "08:00",
  jamSelesai: "12:00",
  kuotaJkn: 10,
  kuotaNonJkn: 5,
  menitPerPasien: 10,
};

const poli = (id: string, kodeBpjs: string) => ({
  id,
  kode: kodeBpjs,
  kodeBpjs,
  aktif: true,
  locationId: `ruang-${id}`,
  location: { nama: id, active: true, deletedAt: null },
});
const praktik = (slotId: string, poliId: string) => ({
  slot: { ...SLOT, id: slotId },
  locationId: `ruang-${poliId}`,
  dokter: { id: "dokter-1", nama: "dr. A" },
});
const surat = (poliKontrol: string, noReferensi: string | null) => ({ dokterId: "dokter-1", poliKontrol, noReferensi });

const mesin = { ambilNomor: vi.fn(), langkahWajib: vi.fn() };
const daftarkan = vi.fn();
const service = makeAnjunganService({ clock: fixedClock(KINI), mesin: mesin as unknown as MesinAntrean, daftarkan });
const ambil = (caraBayar: CaraBayar = "BPJS", slotId: string | null = "slot-1") =>
  service.pasienLama({ identitas: IDENTITAS, caraBayar, slotId }, ACTOR);
const nomorDiambil = () => mesin.ambilNomor.mock.calls[0][0];

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findPasien.mockResolvedValue(PASIEN);
  palsu.findPasienById.mockResolvedValue(PASIEN);
  palsu.listMilikPasien.mockResolvedValue([]);
  palsu.nomorBerikut.mockResolvedValue(3);
  palsu.hitungDiLoket.mockResolvedValue(new Map());
  palsu.listSuratKontrol.mockResolvedValue([]);
  palsu.listPoliAktif.mockResolvedValue([poli("jantung", "JAN"), poli("interna", "INT")]);
  palsu.listCalonLoket.mockResolvedValue([
    { id: "l-1", huruf: "A", nama: "Loket 1", pos: { kelompokPasienBaru: ["BPJS", "Umum"], poli: [] } },
  ]);
  palsu.listLoketDibuka.mockResolvedValue(new Set());
  palsu.findSlot.mockResolvedValue({ ...SLOT, jadwal: { locationId: "ruang-interna", dokterId: "dokter-1" } });
  palsu.findPoliByLokasi.mockResolvedValue(poli("interna", "INT"));
  palsu.terpakaiPerSlot.mockResolvedValue(new Map());
  palsu.slotHariIni.mockResolvedValue([praktik("s-jantung", "jantung"), praktik("s-interna", "interna")]);
  mesin.ambilNomor.mockImplementation(async (data: object) => ({
    ...data,
    id: "a-1",
    tanggal: TANGGAL,
    status: "Booked",
    pasien: { id: "p-1" },
  }));
  mesin.langkahWajib.mockImplementation(async (a: object, aksi: string) => ({ ...a, aksi }));
});

describe("kesiapan", () => {
  it("tanpa loket penerima nomor, anjungan tidak menerima pasien baru", async () => {
    palsu.listCalonLoket.mockResolvedValue([]);
    await expect(service.kesiapan()).resolves.toMatchObject({ menerimaNomor: false, loketPrioritas: false });
  });

  it("menandai adanya loket khusus prioritas", async () => {
    palsu.listCalonLoket.mockResolvedValue([{ id: "l-1", pos: { kelompokPasienBaru: ["Prioritas"], poli: [] } }]);
    await expect(service.kesiapan()).resolves.toMatchObject({ menerimaNomor: true, loketPrioritas: true });
  });

  it("setiap pasien mendapat kunci permintaan sendiri", async () => {
    const [satu, dua] = [await service.kesiapan(), await service.kesiapan()];
    expect(satu.permintaanId).not.toBe(dua.permintaanId);
  });
});

describe("pasienBaru", () => {
  const ambilBaru = () =>
    service.pasienBaru({ permintaanId: "minta-1", caraBayar: "Umum", prioritas: false }, ACTOR);

  it("tiketnya memuat jumlah orang di depan pada loket yang dipilih", async () => {
    mesin.langkahWajib.mockImplementation(async (a: object) => ({ ...a, status: "MenungguAdmisi" }));
    palsu.hitungDiDepan.mockResolvedValue(4);
    const tiket = await ambilBaru();
    expect(tiket).toMatchObject({ awalan: "A", angka: 3, diDepan: 4 });
    expect(palsu.hitungDiDepan.mock.calls[0][0]).toMatchObject({ loketId: "l-1", tanggal: TANGGAL });
  });

  it("permintaan yang diulang mengembalikan nomor yang sudah terbit", async () => {
    await ambilBaru();
    expect(nomorDiambil()).toMatchObject({ id: "minta-1", jenisPasien: "Baru" });
    mesin.ambilNomor.mockRejectedValue(new Error("id sudah ada"));
    palsu.findById.mockResolvedValue({ id: "minta-1", awalan: "A", angka: 3 });
    await expect(ambilBaru()).resolves.toMatchObject({ id: "minta-1", angka: 3 });
  });

  it("gagal sebelum nomor terbit tetap dilaporkan sebagai galat", async () => {
    palsu.listCalonLoket.mockResolvedValue([]);
    palsu.findById.mockResolvedValue(null);
    await expect(ambilBaru()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
  });
});

describe("periksaPasien", () => {
  const slotKontrol = async () => (await service.periksaPasien(IDENTITAS, ACTOR)).slotKontrolId;

  it("menyarankan jadwal di poli surat kontrolnya, bukan jadwal pertama dokter itu", async () => {
    palsu.listSuratKontrol.mockResolvedValue([surat("INT", "SK-1")]);
    expect(await slotKontrol()).toBe("s-interna");
  });

  it("hanya mencari jadwal di poli yang menerima antrean", async () => {
    palsu.listSuratKontrol.mockResolvedValue([surat("JAN", "SK-1")]);
    palsu.listPoliAktif.mockResolvedValue([poli("interna", "INT")]);
    await slotKontrol();
    expect(palsu.slotHariIni).toHaveBeenCalledWith(KINI, { locationIds: ["ruang-interna"] });
  });

  it("pasien yang menunggu obat melihat nomornya, dan poli itu tidak disarankan lagi", async () => {
    palsu.listMilikPasien.mockResolvedValue([{ id: "a-9", status: "MenungguFarmasi", poliId: "interna" }]);
    palsu.listSuratKontrol.mockResolvedValue([surat("INT", "SK-1")]);
    await expect(service.periksaPasien(IDENTITAS, ACTOR)).resolves.toMatchObject({
      tiket: null,
      menungguObat: { id: "a-9" },
    });
    expect(palsu.slotHariIni).toHaveBeenCalledWith(KINI, { locationIds: ["ruang-jantung"] });
  });

  it("tanggal lahir yang salah dijawab sama dengan nomor yang tidak ada", async () => {
    const salah = service.periksaPasien({ ...IDENTITAS, tanggalLahir: "1960-05-02" }, ACTOR);
    const pesan = "Nomor dan tanggal lahir tidak cocok dengan data pasien";
    await expect(salah).rejects.toMatchObject({ code: "NOT_FOUND", message: pesan });
    palsu.findPasien.mockResolvedValue(null);
    await expect(service.periksaPasien(IDENTITAS, ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND", message: pesan });
  });
});

describe("pasienLama", () => {
  it("surat kontrol bernomor untuk poli yang dituju ikut di antrean", async () => {
    palsu.listSuratKontrol.mockResolvedValue([surat("JAN", "SK-JAN"), surat("INT", "SK-INT")]);
    await ambil();
    expect(nomorDiambil()).toMatchObject({ jenisKunjungan: 3, nomorReferensi: "SK-INT", awalan: "INT", angka: 3 });
  });

  it("surat kontrol tanpa nomor BPJS tidak dianggap kunjungan kontrol", async () => {
    palsu.listSuratKontrol.mockResolvedValue([surat("INT", null)]);
    await ambil();
    expect(nomorDiambil()).not.toHaveProperty("jenisKunjungan");
  });

  it.each([
    ["jadwal", { slotId: "slot-9", caraBayar: "BPJS" }],
    ["cara bayar", { slotId: "slot-1", caraBayar: "Umum" }],
  ])("sudah punya nomor dengan %s berbeda → ditolak dengan menyebut nomornya", async (_, beda) => {
    palsu.listMilikPasien.mockResolvedValue([{ id: "a-9", awalan: "JAN", angka: 3, status: "Booked", ...beda }]);
    await expect(ambil()).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("JAN-03") });
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("mengulang pilihan yang sama melanjutkan nomor yang sudah ada", async () => {
    palsu.listMilikPasien.mockResolvedValue([
      {
        id: "a-9",
        tanggal: TANGGAL,
        status: "Booked",
        slotId: "slot-1",
        caraBayar: "BPJS",
        pasien: { id: "p-1" },
      },
    ]);
    await expect(ambil()).resolves.toMatchObject({ id: "a-9", aksi: "hadirAdmisi" });
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });

  it("nomor yang terbit di tempat lain sesaat sebelumnya tidak dibuat dua kali", async () => {
    palsu.listMilikPasien
      .mockResolvedValueOnce([])
      .mockResolvedValue([{ id: "a-9", awalan: "INT", angka: 2, status: "MenungguPoli" }]);
    await expect(ambil()).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("INT-02") });
    expect(palsu.kunciPasien).toHaveBeenCalledWith("p-1", expect.anything());
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });

  it.each([
    ["poli yang sama ditolak", "interna", false],
    ["poli lain boleh", "jantung", true],
  ])("masih menunggu obat, %s", async (_, poliId, boleh) => {
    palsu.listMilikPasien.mockResolvedValue([{ id: "a-9", status: "DilayaniFarmasi", poliId }]);
    if (boleh) await expect(ambil()).resolves.toMatchObject({ id: "a-1" });
    else await expect(ambil()).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("Obat") });
  });

  it("nomor yang sedang berjalan didahulukan dari booking lain hari itu", async () => {
    palsu.listMilikPasien.mockResolvedValue([
      { id: "a-10", status: "Booked" },
      { id: "a-9", status: "MenungguPoli", slotId: "slot-1", caraBayar: "BPJS" },
    ]);
    await expect(ambil()).resolves.toMatchObject({ id: "a-9" });
  });

  it("nomor lain di loket yang terbit bersamaan ditolak dengan pesan yang bisa dimengerti", async () => {
    mesin.langkahWajib.mockRejectedValue(Object.assign(new Error("unik"), { code: "P2002" }));
    await expect(ambil()).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("nomor lain") });
  });

  it("loket yang sesinya melayani jenis pasien lain tidak dianggap terbuka", async () => {
    await ambil();
    expect(palsu.listLoketDibuka).toHaveBeenCalledWith("Lama", expect.any(Date), expect.anything());
  });

  it("nomor dan loketnya terbit dalam satu transaksi", async () => {
    await ambil();
    const tx = mesin.ambilNomor.mock.calls[0][2];
    expect(mesin.langkahWajib.mock.calls[0][1]).toBe("hadirAdmisi");
    expect(mesin.langkahWajib.mock.calls[0][3]).toBe(tx);
  });

  it("pasien umum berdata lengkap langsung didaftarkan ke poli tanpa loket", async () => {
    palsu.findPasien.mockResolvedValue({ ...PASIEN, penjamin: [] });
    palsu.listCalonLoket.mockResolvedValue([]);
    palsu.findById.mockResolvedValue({ id: "a-1", status: "MenungguPoli", loketId: null });
    mesin.ambilNomor.mockImplementation(async (data: object) => ({
      ...data,
      kodebooking: "KODE1",
      tanggal: TANGGAL,
      poli: { location: { id: "ruang-interna", nama: "Interna" } },
      dokter: { id: "dokter-1" },
    }));
    await expect(ambil("Umum")).resolves.toMatchObject({ status: "MenungguPoli" });
    expect(daftarkan.mock.calls[0][0]).toMatchObject({ patientId: "p-1", kodebooking: "KODE1" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("tanpa jadwal dokter, nomor loketnya tetap membawa data pasien", async () => {
    await ambil("BPJS", null);
    expect(nomorDiambil()).toMatchObject({ jenisPasien: "Lama", pasienId: "p-1", awalan: "A", loketId: "l-1" });
    expect(palsu.findSlot).not.toHaveBeenCalled();
  });

  it("kuota yang habis ditolak tanpa membuat nomor", async () => {
    palsu.terpakaiPerSlot.mockResolvedValue(new Map([["slot-1", { jkn: 10, nonJkn: 0 }]]));
    await expect(ambil()).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });
});
