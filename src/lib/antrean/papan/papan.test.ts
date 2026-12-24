import { describe, expect, it } from "vitest";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { antreanUji, sesiUji } from "./contohUji";
import {
  SARING_AWAL,
  adaSaringan,
  aksiTersedia,
  arahSesudahHadir,
  gabungAntrean,
  gantiAntrean,
  giliranLoket,
  mulaiMuat,
  nomorDiLoket,
  penghentian,
  perubahanTerakhir,
  pilihanUnik,
  ringkasPapan,
  saringSelainStatus,
  sebutanHenti,
  sedangDiLoket,
  urlKunjungan,
  urutkanPapan,
} from "./papan";

const jam = (menit: number) => new Date(Date.UTC(2026, 11, 23, 1, menit)).toISOString();
const LOKET_1 = { id: "l-1", nama: "Loket 1", huruf: "A" };
const LOKET_2 = { id: "l-2", nama: "Loket 2", huruf: "B" };
const FARMASI_1 = { id: "f-1", nama: "Loket farmasi 1", huruf: null };

const antrean = (id: string, isi: Partial<AntreanDTO> = {}): AntreanDTO =>
  antreanUji({ id, createdAt: jam(0), loket: LOKET_1, ...isi });
const sesi = (isi: Partial<SesiLoketDTO> = {}): SesiLoketDTO => sesiUji(LOKET_1, isi);
const peta = (...daftar: AntreanDTO[]) => new Map(daftar.map((a) => [a.id, a]));
const id = (daftar: readonly AntreanDTO[]) => daftar.map((a) => a.id);

describe("pemuatan berkala", () => {
  it("jawaban lama tidak menimpa hasil aksi yang lebih baru", () => {
    const papan = peta(antrean("a", { version: 3, status: "DipanggilAdmisi" }));
    const lama = antrean("a", { version: 2 });
    expect(gabungAntrean(papan, [lama]).get("a")?.status).toBe("DipanggilAdmisi");
    expect(gantiAntrean(papan, [lama]).get("a")?.status).toBe("DipanggilAdmisi");
  });

  it("versi sama memakai data server, misalnya status kirim task yang berubah", () => {
    const papan = peta(antrean("a", { estimasiAt: null }));
    expect(gabungAntrean(papan, [antrean("a", { estimasiAt: jam(9) })]).get("a")?.estimasiAt).toBe(jam(9));
  });

  it("muat penuh membuang antrean yang tidak ada lagi, muat perubahan tidak", () => {
    const papan = peta(antrean("a"), antrean("b"));
    expect([...gantiAntrean(papan, [antrean("b")]).keys()]).toEqual(["b"]);
    expect([...gabungAntrean(papan, [antrean("c")]).keys()]).toEqual(["a", "b", "c"]);
  });

  it("permintaan berikutnya mundur 10 detik dari perubahan terakhir yang sudah diterima", () => {
    const terakhir = perubahanTerakhir([antrean("a", { updatedAt: jam(5) }), antrean("b")], jam(1));
    expect(terakhir).toBe(jam(5));
    expect(perubahanTerakhir([], terakhir)).toBe(jam(5));
    expect(mulaiMuat(jam(5))).toBe("2026-12-23T01:04:50.000Z");
  });
});

describe("daftar", () => {
  it("yang masih di loket di atas, yang sudah selesai paling bawah", () => {
    const daftar = peta(
      antrean("selesai", { status: "Selesai", createdAt: jam(0) }),
      antrean("poli", { status: "MenungguPoli", createdAt: jam(1) }),
      antrean("dilayani", { status: "DilayaniAdmisi", createdAt: jam(3) }),
      antrean("menunggu", { createdAt: jam(2) }),
    );
    expect(id(urutkanPapan(daftar))).toEqual(["menunggu", "dilayani", "poli", "selesai"]);
  });

  it("mencari di nomor, nama, dan No. RM tanpa membedakan huruf besar", () => {
    const daftar = [
      antrean("a", { nomor: "A-01" }),
      antrean("b", { nomor: "JAN-01", pasien: { id: "p", noRm: "26120007", nama: "Siti Aminah" } }),
    ];
    const cari = (kata: string) => id(saringSelainStatus(daftar, { ...SARING_AWAL, kata }));
    expect(cari(" a-01 ")).toEqual(["a"]);
    expect(cari("AMINAH")).toEqual(["b"]);
    expect(cari("0007")).toEqual(["b"]);
    expect(adaSaringan({ ...SARING_AWAL, kata: "  " })).toBe(false);
    expect(adaSaringan({ ...SARING_AWAL, loketId: "l-1" })).toBe(true);
  });

  it("pilihan loket diurutkan menurut angkanya", () => {
    const loket = (n: number) => antrean(`a${n}`, { loket: { id: `l-${n}`, nama: `Loket ${n}`, huruf: "A" } });
    expect(pilihanUnik([loket(10), loket(2), loket(2)], "loket").map((p) => p.nama)).toEqual(["Loket 2", "Loket 10"]);
  });

  it("ringkasan memisahkan yang diteruskan, dipanggil ulang, dan gugur", () => {
    const daftar = [
      antrean("a", { statusAt: jam(0) }),
      antrean("b", { status: "DipanggilAdmisi", panggilanKe: 2 }),
      antrean("c", { status: "DipanggilPoli", sumber: "MJKN" }),
      antrean("d", { status: "TidakHadir" }),
      antrean("e", { status: "Booked", sumber: "Loket" }),
    ];
    expect(ringkasPapan(daftar, Date.parse(jam(45)))).toEqual({
      total: 5,
      anjungan: 3,
      loket: 1,
      online: 1,
      booking: 1,
      menunggu: 1,
      terlama: 45,
      dipanggil: 1,
      dipanggilUlang: 1,
      diteruskan: 1,
      gugur: 1,
    });
  });
});

describe("loket", () => {
  it("giliran: prioritas dahulu, lalu yang paling lama tiba di loket", () => {
    const daftar = [
      antrean("booking", { createdAt: jam(0), statusAt: jam(30) }),
      antrean("lama", { createdAt: jam(5), statusAt: jam(5) }),
      antrean("lansia", { statusAt: jam(40), prioritas: true }),
    ];
    expect(giliranLoket(daftar, sesi(), [])).toMatchObject({ berikutnya: { id: "lansia" }, menunggu: 3 });
    expect(giliranLoket(daftar.slice(0, 2), sesi(), []).berikutnya?.id).toBe("lama");
  });

  it("antrean sendiri kosong: membantu loket lain di pos yang sama saja", () => {
    const daftar = [antrean("b", { loket: LOKET_2 })];
    expect(giliranLoket(daftar, sesi(), ["l-1", "l-2"])).toMatchObject({
      berikutnya: { id: "b" },
      membantu: "Loket 2",
      menunggu: 0,
    });
    expect(giliranLoket(daftar, sesi(), ["l-1"]).berikutnya).toBeNull();
  });

  it("jenis pasien sesi ikut menyaring giliran", () => {
    const daftar = [antrean("baru"), antrean("lama", { jenisPasien: "Lama" })];
    expect(giliranLoket(daftar, sesi({ jenisPasien: "Lama" }), []).berikutnya?.id).toBe("lama");
  });

  it("pasien di loket ini ditentukan dari loket pemanggil, bukan loket nomornya", () => {
    const daftar = [
      antrean("a", { status: "DipanggilAdmisi", loketPemanggil: LOKET_2 }),
      antrean("b", { status: "DilayaniAdmisi", loket: LOKET_2, loketPemanggil: LOKET_1, statusAt: jam(3) }),
      antrean("c", { status: "MenungguPoli", loketPemanggil: LOKET_1, statusAt: jam(9) }),
    ];
    expect(sedangDiLoket(daftar, sesi())?.id).toBe("b");
    expect(sedangDiLoket(daftar.slice(0, 1), sesi())).toBeNull();
  });

  it("loket farmasi memanggil menurut nomor FA, hanya yang obatnya sudah ditelaah dan sudah ambil nomor", () => {
    const farmasi = sesiUji(FARMASI_1, { layanan: "Farmasi" });
    const siap = (kunci: string, nomorFarmasi: string | null, isi: Partial<AntreanDTO> = {}) =>
      antrean(kunci, { status: "DilayaniFarmasi", nomorFarmasi, ...isi });
    const telaah = siap("telaah", "FA-001", { status: "MenungguFarmasi" });
    const giliran = (...daftar: AntreanDTO[]) => giliranLoket(daftar, farmasi, ["f-1", "f-2"]);
    const berikutnya = (...daftar: AntreanDTO[]) => giliran(...daftar).berikutnya?.id;

    expect(giliran(antrean("admisi"), siap("tanpa", null))).toEqual({ berikutnya: null, membantu: null, menunggu: 0 });
    expect(giliran(telaah, siap("b", "FA-010", { statusAt: jam(1) }), siap("a", "FA-009", { statusAt: jam(9) }))).toEqual({
      berikutnya: expect.objectContaining({ id: "a" }),
      membantu: null,
      menunggu: 2,
    });
    expect(giliran({ ...telaah, id: "kedua", nomorFarmasi: "FA-002" }, telaah)).toEqual({
      berikutnya: null,
      membantu: null,
      menunggu: 0,
      lebihAwal: { antrean: telaah, jumlah: 2 },
    });
    expect(berikutnya(siap("ribuan", "FA-1000"), siap("ratusan", "FA-999"))).toBe("ratusan");
    expect(berikutnya(siap("biasa", "FA-002"), siap("lansia", "FA-008", { prioritas: true }))).toBe("lansia");
    const dilewati = (kunci: string, menit: number) => siap(kunci, "FA-001", { prioritas: true, dilewatiAt: jam(menit) });
    expect(berikutnya(dilewati("a", 1), siap("b", "FA-020"))).toBe("b");
    expect(berikutnya(dilewati("terakhir", 9), dilewati("pertama", 3))).toBe("pertama");
  });

  it("pasien di loket farmasi = yang dipanggil dari loket itu", () => {
    const farmasi = sesiUji(FARMASI_1, { layanan: "Farmasi" });
    const dipanggil = antrean("a", { status: "DipanggilFarmasi", loketPemanggil: FARMASI_1 });
    expect(sedangDiLoket([dipanggil], farmasi)?.id).toBe("a");
    expect(sedangDiLoket([{ ...dipanggil, status: "DilayaniFarmasi" }], farmasi)).toBeNull();
  });

  it("loket pendaftaran menyebut nomor kedatangan, farmasi nomor farmasinya", () => {
    const a = antrean("a", { nomor: "A-01", nomorPoli: "INT-03", nomorFarmasi: "FA-005" });
    expect([nomorDiLoket(a, "Admisi"), nomorDiLoket(a, "Farmasi")]).toEqual(["A-01", "FA-005"]);
  });

  it("aksi mengikuti status", () => {
    const aksi = (status: AntreanDTO["status"]) =>
      Object.entries(aksiTersedia({ status })).flatMap(([nama, boleh]) => (boleh ? [nama] : []));
    expect(aksi("Booked")).toEqual(["hadir"]);
    expect(aksi("MenungguAdmisi")).toEqual(["panggil"]);
    expect(aksi("DipanggilAdmisi")).toEqual(["ulang", "respon"]);
    expect(aksi("DilayaniAdmisi")).toEqual(["respon"]);
    expect(aksi("MenungguPoli")).toEqual([]);
  });

  describe("menghentikan antrean", () => {
    const SEMUA_IZIN = { melayani: true, membatalkan: true, ubahKunjungan: true };
    const henti = (isi: Partial<AntreanDTO>, izin = {}) =>
      sebutanHenti(penghentian(antrean("a", { status: "DipanggilAdmisi", ...isi }), { ...SEMUA_IZIN, ...izin }));

    it("tanpa kunjungan bisa dibatalkan, dengan kunjungan hanya ditandai tidak hadir", () => {
      expect(henti({})).toBe("Batal atau tidak hadir");
      expect(henti({ kunjunganId: "k-1" })).toBe("Tidak hadir");
      expect(henti({ status: "Booked", kunjunganId: "k-1" })).toBe("Tidak hadir");
      expect(henti({ status: "MenungguPoli", kunjunganId: "k-1" })).toBeNull();
    });

    it("mengikuti izin petugas", () => {
      expect(henti({}, { membatalkan: false })).toBe("Tidak hadir");
      expect(henti({}, { melayani: false })).toBe("Batalkan antrean");
      expect(henti({ kunjunganId: "k-1" }, { ubahKunjungan: false })).toBeNull();
    });
  });

  it("antrean yang sudah punya kunjungan dibuka di detail kunjungannya", () => {
    const terdaftar = antrean("a", { kunjunganId: "k-1", pasien: { id: "p-1", noRm: "26120001", nama: "Siti Aminah" } });
    expect(urlKunjungan(terdaftar)).toBe("/ehis-registration/pasien/26120001/kunjungan/k-1");
    expect(urlKunjungan(terdaftar, "penjamin")).toBe("/ehis-registration/pasien/26120001/kunjungan/k-1?tab=penjamin");
    expect(urlKunjungan({ ...terdaftar, kunjunganId: null })).toBeNull();
    expect(urlKunjungan({ ...terdaftar, pasien: null })).toBeNull();
  });

  it("sesudah ditandai hadir, petugas tahu ke mana pasien diarahkan", () => {
    const kePoli = antrean("a", { status: "MenungguPoli", nomor: "INT-03", nomorPoli: "INT-03" });
    expect(arahSesudahHadir(kePoli)).toContain("nomor INT-03");
    const keLoket = antrean("b", { status: "MenungguAdmisi", loket: LOKET_1 });
    expect(arahSesudahHadir(keLoket)).toBe(`Menunggu dipanggil di ${LOKET_1.nama}`);
  });
});
