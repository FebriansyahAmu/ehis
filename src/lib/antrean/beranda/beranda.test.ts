import { describe, expect, it } from "vitest";
import { antreanUji, posUji, sesiUji, taskUji } from "@/lib/antrean/papan/contohUji";
import { jadwalUji, slotUji } from "@/lib/master/jadwalDokter/contohUji";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";
import type { KunjunganListItemDTO } from "@/lib/schemas/kunjungan";
import { alurPasien, jumlahSumber } from "./alurPasien";
import { loketHariIni } from "./loketHariIni";
import { penunggu, perTitik, tempatTunggu } from "./menunggu";
import { perluPerhatian, type Perhatian, type SumberPerhatian } from "./perhatian";
import { poliHariIni } from "./poliHariIni";

const KINI = new Date(2026, 11, 23, 10, 0);
const lalu = (menit: number) => new Date(KINI.getTime() - menit * 60_000).toISOString();
const JANTUNG = { id: "p-jan", kode: "JAN", kodeBpjs: null, nama: "Jantung", locationId: "ruang-JAN" };
const LOKET_A = { id: "l-A", nama: "Loket 1", huruf: "A" };
const LOKET_B = { id: "l-B", nama: "Loket 2", huruf: "B" };

let urut = 0;
const antrean = (status: StatusAntrean, menit = 5, isi: Partial<AntreanDTO> = {}): AntreanDTO => {
  urut += 1;
  return antreanUji({ id: `a${urut}`, createdAt: lalu(menit), status, statusAt: lalu(menit), ...isi });
};

describe("sedang menunggu", () => {
  it("dihitung sejak statusnya berubah, bukan sejak booking dibuat", () => {
    const checkIn = antrean("MenungguPoli", 12, { createdAt: lalu(14 * 60) });
    expect(penunggu([checkIn, antrean("DilayaniPoli", 3)], KINI.getTime())).toEqual([
      { antrean: checkIn, titik: "poli", menit: 12 },
    ]);
  });

  it("paling lama lebih dulu dan diringkas per titik", () => {
    const daftar = [antrean("MenungguPoli", 3), antrean("MenungguAdmisi", 9), antrean("MenungguPoli", 15)];
    const menunggu = penunggu(daftar, KINI.getTime());
    expect(menunggu.map((p) => p.menit)).toEqual([15, 9, 3]);
    expect(perTitik(menunggu)).toEqual([
      { titik: "loket", jumlah: 1, terlama: 9 },
      { titik: "poli", jumlah: 2, terlama: 15 },
      { titik: "farmasi", jumlah: 0, terlama: null },
    ]);
  });

  it("menyebut tempat menunggu", () => {
    const tempat = (a: AntreanDTO) => penunggu([a], KINI.getTime()).map(tempatTunggu)[0];
    expect(tempat(antrean("MenungguPoli", 1, { poli: JANTUNG }))).toBe("Poli Jantung");
    expect(tempat(antrean("MenungguAdmisi", 1, { loket: LOKET_A }))).toBe("Loket 1");
    expect(tempat(antrean("MenungguAdmisi"))).toBe("loket admisi");
  });
});

describe("perlu ditindaklanjuti", () => {
  const cari = (daftar: AntreanDTO[], isi: Partial<SumberPerhatian> = {}) =>
    perluPerhatian({
      daftar,
      pos: [posUji([LOKET_A, LOKET_B])],
      sesi: [sesiUji(LOKET_A), sesiUji(LOKET_B)],
      belumSelesai: null,
      lihatKiriman: true,
      sekarang: KINI.getTime(),
      ...isi,
    });
  const jenis = (p: Perhatian[]) => p.map((x) => `${x.jenis}:${x.nada}`);

  it("kosong bila semua lancar", () => {
    expect(cari([antrean("MenungguPoli", 29), antrean("Selesai", 90)])).toEqual([]);
  });

  it("tunggu lama: amber sejak 30 menit, rose sejak 60 menit", () => {
    expect(cari([antrean("MenungguPoli", 30)])).toMatchObject([{ nada: "amber", batas: 30, jumlah: 1 }]);
    expect(cari([antrean("MenungguPoli", 45), antrean("MenungguFarmasi", 75, { nomorFarmasi: "FA-001" })])).toMatchObject([
      { nada: "rose", batas: 60, jumlah: 1, terlama: { menit: 75 } },
    ]);
    expect(jenis(cari([antrean("MenungguFarmasi", 75)]))).not.toContain("tungguLama:rose");
  });

  it("kiriman BPJS: gagal rose, terlambat amber, yang baru antre diabaikan", () => {
    const gagal = antrean("Selesai", 1, {
      tasks: [taskUji(3, lalu(60), "gagal"), taskUji(4, lalu(50), "menunggu")],
    });
    const terlambat = antrean("Selesai", 1, { tasks: [taskUji(3, lalu(20), "menunggu")] });
    const baru = antrean("Selesai", 1, { tasks: [taskUji(3, lalu(1), "menunggu"), taskUji(1, lalu(60), "tertahan")] });
    expect(cari([gagal, terlambat])).toMatchObject([
      { jenis: "kirimBpjs", nada: "rose", gagal: 1, terlambat: 2, nomor: [gagal.nomor] },
    ]);
    expect(cari([terlambat, baru])).toMatchObject([{ nada: "amber", terlambat: 1, nomor: [terlambat.nomor] }]);
    expect(cari([baru])).toEqual([]);
    expect(cari([gagal], { lihatKiriman: false })).toEqual([]);
  });

  it("kunjungan hari sebelumnya yang belum selesai, dipilah menurut tindak lanjutnya", () => {
    const halaman = "/ehis-registration?tab=rj";
    const daftar = ["InService", "Queued", "Registered"].map((status) => ({ status }) as KunjunganListItemDTO);
    expect(cari([], { belumSelesai: { daftar, lebih: true, halaman } })).toEqual([
      { jenis: "belumSelesai", nada: "amber", menungguDokter: 1, tidakDilayani: 2, lebih: true, halaman },
    ]);
    expect(cari([], { belumSelesai: { daftar: [], lebih: false, halaman } })).toEqual([]);
  });

  it("loket tanpa petugas yang masih punya antrean", () => {
    const sesi = [sesiUji(LOKET_A)];
    const daftar = [
      antrean("MenungguAdmisi", 5, { loket: LOKET_A }),
      antrean("MenungguAdmisi", 5, { loket: LOKET_B }),
      antrean("MenungguAdmisi", 5, { loket: LOKET_B }),
      antrean("Selesai", 5, { loket: LOKET_B }),
    ];
    expect(cari(daftar, { sesi })).toMatchObject([
      { jenis: "loketKosong", loket: [{ nama: "Loket 2", huruf: "B", menunggu: 2 }] },
    ]);
    expect(cari(daftar, { sesi: null })).toEqual([]);
  });

  it("anjungan berhenti hanya bila tidak satu pun loket menerima nomor", () => {
    const tutup = { terimaNomor: false };
    expect(jenis(cari([], { pos: [posUji([LOKET_A, LOKET_B], tutup)] }))).toEqual(["tanpaLoket:rose"]);
    expect(cari([], { pos: [posUji([LOKET_A], tutup), posUji([LOKET_B])] })).toEqual([]);
    expect(cari([], { pos: null })).toEqual([]);
  });

  it("resep menunggu 30 menit tetapi pasiennya belum mengambil nomor farmasi", () => {
    const tertahan = antrean("MenungguFarmasi", 30);
    const daftar = [tertahan, antrean("DilayaniFarmasi", 29), antrean("DilayaniPoli", 90)];
    expect(cari(daftar)).toEqual([{ jenis: "tanpaNomorFarmasi", nada: "amber", nomor: [tertahan.nomor] }]);
  });

  it("belum datang dan booking lewat; yang mendesak di atas", () => {
    const dipanggil = antrean("DipanggilPoli", 1, { panggilanKe: 3 });
    const baruDipanggil = antrean("DipanggilAdmisi", 1, { panggilanKe: 1 });
    const telat = antrean("Booked", 600, { estimasiAt: lalu(10) });
    const nanti = antrean("Booked", 600, { estimasiAt: lalu(-10) });
    const hasil = cari([dipanggil, baruDipanggil, telat, nanti, antrean("MenungguPoli", 90)]);
    expect(jenis(hasil)).toEqual(["tungguLama:rose", "belumDatang:amber", "bookingLewat:amber"]);
    expect(hasil[1]).toMatchObject({ antrean: [dipanggil] });
    expect(hasil[2]).toMatchObject({ nomor: [telat.nomor] });
  });
});

describe("alur pasien", () => {
  it("jumlah per tahap, rincian status, dan yang batal di luar tahap", () => {
    const daftar = (
      ["Booked", "MenungguAdmisi", "DipanggilAdmisi", "DipanggilPoli", "Batal", "TidakHadir"] as const
    ).map((s) => antrean(s));
    const { tahap, gugur, total, terpadat } = alurPasien(daftar);
    expect(tahap.map((t) => t.jumlah)).toEqual([1, 2, 1, 0, 0]);
    expect(tahap.map((t) => t.rincian)).toEqual([
      "belum check-in",
      "1 menunggu, 1 dipanggil",
      "1 dipanggil",
      "kosong",
      "belum ada",
    ]);
    expect([gugur, total, terpadat]).toEqual([2, 6, "admisi"]);
    expect(jumlahSumber(daftar)[0]).toEqual({ sumber: "Onsite", jumlah: 6 });
  });

  it("jumlah yang seri tidak menandai tahap terpadat", () => {
    expect(alurPasien([antrean("MenungguAdmisi"), antrean("MenungguPoli")]).terpadat).toBeNull();
    expect(alurPasien([antrean("Booked"), antrean("Selesai")]).terpadat).toBeNull();
  });
});

describe("poli hari ini", () => {
  const [SELASA, RABU] = [2, 3];
  const JADWAL = [
    jadwalUji("dr. J", "JAN", [slotUji(RABU, "08:00", "12:00")]),
    jadwalUji("dr. U", "UMU", [slotUji(RABU, "13:00", "15:00")]),
    jadwalUji("dr. T", "THT", [slotUji(RABU, "07:00", "09:00")]),
    jadwalUji("dr. G", "GIG", [slotUji(SELASA, "08:00", "12:00")]),
  ];
  const MATA = { id: "p-mat", kode: "MAT", kodeBpjs: null, nama: "Mata", locationId: "ruang-MAT" };

  it("praktik hari ini atau punya antrean; yang menunggu di atas, lalu yang sedang praktik", () => {
    const daftar = [
      antrean("MenungguPoli", 15, { poli: MATA }),
      antrean("DilayaniPoli", 5, { poli: JANTUNG }),
      antrean("Booked", 5, { poli: JANTUNG }),
      antrean("Batal", 5, { poli: JANTUNG }),
    ];
    const hasil = poliHariIni(daftar, JADWAL, KINI);
    expect(hasil.map((p) => [p.locationId, p.menunggu, p.praktik?.keadaan])).toEqual([
      ["ruang-MAT", 1, "tidakAda"],
      ["ruang-JAN", 0, "berlangsung"],
      ["ruang-UMU", 0, "akan"],
      ["ruang-THT", 0, "selesai"],
    ]);
    expect(hasil[0]).toMatchObject({ nama: "Mata", terlama: 15, terpakai: 1, kuota: 0 });
    expect(hasil[1]).toMatchObject({ dilayani: 1, terpakai: 2, kuota: 30, praktik: { dokter: 1, sampai: "12:00" } });
  });

  it("jadwal belum termuat: antrean tetap tampil tanpa keterangan praktik", () => {
    expect(poliHariIni([antrean("MenungguPoli", 5, { poli: MATA })], null, KINI)).toMatchObject([
      { nama: "Mata", menunggu: 1, praktik: null },
    ]);
  });

  it("dokter cuti dan poliklinik yang belum terdaftar di antrean tidak ditampilkan", () => {
    const slot = [slotUji(RABU, "08:00", "12:00")];
    const gizi = { locationId: "ruang-GIZ", nama: "Gizi", kode: null, terimaAntrean: false };
    expect(poliHariIni([], [jadwalUji("dr. J", "JAN", slot, { status: "Cuti" })], KINI)).toEqual([]);
    expect(poliHariIni([], [jadwalUji("dr. G", "GIZ", slot, { poli: gizi })], KINI)).toEqual([]);
  });
});

describe("loket admisi", () => {
  it("yang dilayani mengikuti loket pemanggil, bukan loket nomornya", () => {
    const milikB = antrean("DipanggilAdmisi", 1, { loket: LOKET_B, loketPemanggil: LOKET_A });
    const daftar = [
      milikB,
      antrean("MenungguAdmisi", 8, { loket: LOKET_A }),
      antrean("MenungguAdmisi", 3, { loket: LOKET_A }),
      antrean("MenungguAdmisi"),
    ];
    const sesi = sesiUji(LOKET_A);
    const { pos, tanpaLoket } = loketHariIni(daftar, [posUji([LOKET_A, LOKET_B]), posUji([])], [sesi], KINI.getTime());
    expect(pos).toHaveLength(1);
    expect(pos[0].loket).toMatchObject([
      { huruf: "A", menunggu: 2, terlama: 8, melayani: milikB, sesi },
      { huruf: "B", menunggu: 0, terlama: null, melayani: null, sesi: null },
    ]);
    expect(tanpaLoket).toBe(1);
  });
});
