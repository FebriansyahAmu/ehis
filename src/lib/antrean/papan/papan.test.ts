import { describe, expect, it } from "vitest";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import {
  SARING_AWAL,
  adaSaringan,
  aksiTersedia,
  gabungAntrean,
  gantiAntrean,
  giliranLoket,
  mulaiMuat,
  perubahanTerakhir,
  pilihanUnik,
  ringkasPapan,
  saringSelainStatus,
  sedangDiLoket,
  urutkanPapan,
} from "./papan";

const jam = (menit: number) => new Date(Date.UTC(2026, 11, 23, 1, menit)).toISOString();
const LOKET_1 = { id: "l-1", nama: "Loket 1", huruf: "A" };
const LOKET_2 = { id: "l-2", nama: "Loket 2", huruf: "B" };

const antrean = (id: string, isi: Partial<AntreanDTO> = {}): AntreanDTO => ({
  id,
  kodebooking: `20261223${id.toUpperCase()}`,
  nomor: id,
  tanggal: "2026-12-23",
  sumber: "Onsite",
  jenisPasien: "Baru",
  caraBayar: "BPJS",
  prioritas: false,
  status: "MenungguAdmisi",
  statusAt: jam(0),
  panggilanKe: 0,
  dipanggilAt: null,
  estimasiAt: null,
  alasanBatal: null,
  pasien: null,
  poli: null,
  dokter: null,
  loket: LOKET_1,
  loketPemanggil: null,
  kunjunganId: null,
  tasks: [],
  version: 1,
  createdAt: jam(0),
  updatedAt: jam(0),
  ...isi,
});
const sesi = (isi: Partial<SesiLoketDTO> = {}): SesiLoketDTO => ({
  id: "s-1",
  loket: { ...LOKET_1, posId: "pos-1", pos: "Pos 1" },
  petugas: "Petugas A",
  milikSaya: true,
  jenisPasien: "Semua",
  dibukaAt: jam(0),
  ditutupAt: null,
  ...isi,
});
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
      antrean("e", { status: "Booked" }),
    ];
    expect(ringkasPapan(daftar, Date.parse(jam(45)))).toEqual({
      total: 5,
      online: 1,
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

  it("aksi mengikuti status", () => {
    expect(aksiTersedia({ status: "MenungguAdmisi" })).toEqual({ panggil: true, ulang: false, respon: false, batal: true });
    expect(aksiTersedia({ status: "DilayaniAdmisi" })).toEqual({ panggil: false, ulang: false, respon: true, batal: true });
    expect(aksiTersedia({ status: "MenungguPoli" })).toEqual({ panggil: false, ulang: false, respon: false, batal: false });
  });
});
