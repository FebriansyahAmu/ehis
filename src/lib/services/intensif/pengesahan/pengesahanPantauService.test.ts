import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal/intensif/pengesahanPantauDal", () => ({}));
vi.mock("../dokterPemutus", () => ({ makeDokterPemutus: () => ({}) }));
vi.mock("../rawatLembar", () => ({}));

import type { Actor } from "@/lib/auth/actor";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { makePengesahanPantauService } from "./pengesahanPantauService";

const jam = (teks: string) => parseClientDateTime(teks)!;
const KINI = jam("2027-01-03T09:00");
const UBAH = jam("2027-01-03T06:30");
const DOKTER = { pegawaiId: "p-1", nama: "dr. Budi" };
const aktor = (areaKerja: string[] = ["Intensif"]) => ({ userId: "u-1", pegawaiId: "p-1", areaKerja }) as unknown as Actor;
const KEMARIN = { tanggal: "2027-01-02", perubahanAt: UBAH.toISOString() };

function rawat({ keluarAt = null as Date | null } = {}) {
  return {
    kunjungan: { dpjpId: "d-1" }, kunjunganIds: ["ri", "igd"], masa: [{ masukAt: jam("2027-01-01T20:00"), keluarAt }], aturan: { Pagi: "07:00" },
    jenis: keluarAt ? null : "ICU", ruanganLembar: () => "ICU 1", keluarAt,
    rentang: (tanggal: string) => ({ mulaiAt: jam(`${tanggal}T07:00`), akhirAt: new Date(jam(`${tanggal}T07:00`).getTime() + 86_400_000) }),
  } as never;
}

function layanan({ disahkan = [] as object[], dokter = DOKTER as typeof DOKTER | null, dpjp = false, keluarAt = null as Date | null } = {}) {
  const buat = vi.fn(async (data: object) => data);
  const dal = {
    buat, cari: async () => null, listPengesahan: async () => disahkan, dpjpnya: vi.fn(async () => dpjp),
    perubahanHarian: vi.fn(async () => [{ tanggal: "2027-01-01", perubahanAt: jam("2027-01-01T23:00") }, { tanggal: "2027-01-02", perubahanAt: UBAH }, { tanggal: "2027-01-03", perubahanAt: KINI }]),
  };
  const isi = rawat({ keluarAt });
  const service = makePengesahanPantauService({ dal: dal as never, dokterSendiri: async () => dokter, muatRawat: async () => isi, clock: { now: () => KINI } });
  return { buat, dal, ringkas: (tanggal: string, oleh = aktor()) => service.ringkas(isi, tanggal, oleh, dokter, KINI), sahkan: (input = KEMARIN, oleh = aktor()) => service.sahkan("ri", input, oleh, "minta-1") };
}

const tersimpan = (tanggal: string, perubahanAt: Date) => ({ tanggal, perubahanAt, createdAt: jam("2027-01-03T08:00"), dokter: "dr. Sari", ruanganNama: "ICU 1" });

describe("keadaan pengesahan lembar", () => {
  it("lembar yang harinya belum selesai belum bisa disahkan, yang lama ditagih", async () => {
    expect(await layanan().ringkas("2027-01-03")).toMatchObject({ keadaan: "Berjalan", boleh: true, belum: ["2027-01-01", "2027-01-02"] });
  });

  it("isi yang berubah sesudah disahkan perlu disahkan ulang", async () => {
    const { ringkas } = layanan({ disahkan: [tersimpan("2027-01-01", jam("2027-01-01T23:00")), tersimpan("2027-01-02", jam("2027-01-03T05:00"))] });
    expect(await ringkas("2027-01-02")).toMatchObject({ keadaan: "Berubah", terakhir: { dokter: "dr. Sari" }, belum: ["2027-01-02"] });
    expect(await ringkas("2027-01-01")).toMatchObject({ keadaan: "Sah" });
  });

  it("hari terakhir di ruang intensif lengkap saat pasien keluar", async () => {
    expect(await layanan({ keluarAt: jam("2027-01-03T08:30") }).ringkas("2027-01-03")).toMatchObject({ keadaan: "Belum" });
  });
});

describe("mengesahkan lembar", () => {
  it("nama dokter, ruangan, dan jamnya dari server", async () => {
    const { buat, sahkan } = layanan();
    expect(await sahkan()).toEqual({ dokter: "dr. Budi", ruangan: "ICU 1", pada: KINI.toISOString() });
    expect(buat).toHaveBeenCalledWith({
      id: "minta-1", kunjunganId: "ri", tanggal: "2027-01-02", perubahanAt: UBAH, ruanganNama: "ICU 1", dokter: "dr. Budi", dokterPegawaiId: "p-1", authorUserId: "u-1", createdAt: KINI,
    });
  });

  it("hanya DPJP atau dokter yang bertugas di ruang intensif", async () => {
    await expect(layanan({ dokter: null }).sahkan()).rejects.toThrow("DPJP");
    await expect(layanan().sahkan(KEMARIN, aktor(["RawatInap"]))).rejects.toThrow("DPJP");
    await expect(layanan({ dpjp: true }).sahkan(KEMARIN, aktor(["RawatInap"]))).resolves.toMatchObject({ dokter: "dr. Budi" });
  });

  it("ditolak bila isinya berubah, belum lengkap, atau sudah disahkan", async () => {
    await expect(layanan().sahkan({ ...KEMARIN, perubahanAt: jam("2027-01-03T06:00").toISOString() })).rejects.toThrow("baru saja berubah");
    await expect(layanan().sahkan({ tanggal: "2027-01-03", perubahanAt: KINI.toISOString() })).rejects.toThrow("belum lengkap");
    await expect(layanan({ disahkan: [tersimpan("2027-01-02", UBAH)] }).sahkan()).rejects.toThrow("sudah disahkan");
    await expect(layanan().sahkan({ tanggal: "2026-12-30", perubahanAt: KINI.toISOString() })).rejects.toThrow("tidak berisi");
  });
});
