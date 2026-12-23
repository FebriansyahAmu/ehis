import { describe, expect, it } from "vitest";
import { jadwalUji, slotUji } from "@/lib/master/jadwalDokter/contohUji";
import type { PosConfig } from "../loketAntrean";
import type { AntreanRecord, KirimStatus, TaskId } from "../types";
import { alurPasien, antreanHariIni, loketHariIni, menitMenunggu, penunggu, perluPerhatian, perTitik, poliHariIni, tanggalAntrean, type Perhatian } from "./ringkasan";

// Rabu, 23 Desember 2026 pukul 10.00.
const KINI = new Date(2026, 11, 23, 10, 0);
const lalu = (menit: number) => KINI.getTime() - menit * 60_000;

let urut = 0;
function rec(status: AntreanRecord["status"], isi: Partial<AntreanRecord> & { task?: [TaskId, number, KirimStatus?][] } = {}): AntreanRecord {
  const { task = [], ...sisa } = isi;
  urut += 1;
  return {
    kodebooking: `K${urut}`, nomorAntrean: `JAN-${urut}`, tanggal: tanggalAntrean(KINI), jenisPasien: "Lama", sumber: "Onsite", caraBayar: "Umum",
    pasien: { nama: "Pasien" }, kodepoli: "JAN", poli: "Jantung", dokter: "dr. A", angkaAntrean: urut, status, createdAt: lalu(5),
    tasks: task.map(([taskid, menit, kirim = "terkirim"]) => ({ taskid, waktu: lalu(menit), kirim, attempts: 1 })),
    ...sisa,
  };
}

const pos = (tutup = ""): PosConfig[] => [
  { kode: "RJ", nama: "Rawat jalan", poli: [], pasienBaru: ["Umum"], loket: [..."AB"].map((h, i) => ({ kode: `RJ-0${i + 1}`, nama: `Loket ${i + 1}`, huruf: h, tutup: tutup.includes(h) })) },
];
const A = { pos: "RJ", loket: "RJ-01" };
const B = { pos: "RJ", loket: "RJ-02" };

describe("menunggu", () => {
  it("dihitung sejak task tahapnya, bukan sejak booking dibuat", () => {
    const checkIn = rec("MenungguPoli", { createdAt: lalu(14 * 60), task: [[3, 12]] });
    expect(menitMenunggu(checkIn, KINI.getTime())).toBe(12);
    expect(menitMenunggu(rec("MenungguAdmisi", { createdAt: lalu(7) }), KINI.getTime())).toBe(7);
    expect(menitMenunggu(rec("DilayaniPoli", { task: [[4, 3]] }), KINI.getTime())).toBeNull();
  });

  it("urut paling lama, lalu dibagi per titik", () => {
    const daftar = penunggu(
      [rec("MenungguPoli", { task: [[3, 10]] }), rec("MenungguFarmasi", { task: [[5, 20]] }), rec("MenungguPoli", { task: [[3, 40]] }), rec("Selesai"), rec("Booked")],
      KINI.getTime(),
    );
    expect(daftar.map((p) => p.menit)).toEqual([40, 20, 10]);
    expect(perTitik(daftar)).toEqual([
      { titik: "loket", n: 0, terlama: null },
      { titik: "poli", n: 2, terlama: 40 },
      { titik: "farmasi", n: 1, terlama: 20 },
    ]);
  });

  it("antrean hari lain tidak ikut", () => {
    const kemarin = rec("MenungguPoli", { tanggal: "22 Desember 2026" });
    const hariIni = rec("MenungguPoli");
    expect(antreanHariIni({ a: kemarin, b: hariIni }, KINI)).toEqual([hariIni]);
  });
});

describe("perlu ditindaklanjuti", () => {
  const cari = (list: AntreanRecord[], daftarPos = pos(), panggilan = {}) => perluPerhatian({ list, daftarPos, panggilan, sekarang: KINI.getTime() });
  const jenis = (p: Perhatian[]) => p.map((x) => `${x.jenis}:${x.nada}`);

  it("kosong bila semua lancar", () => {
    expect(cari([rec("MenungguPoli", { task: [[3, 29]] }), rec("Selesai", { task: [[5, 60]] })])).toEqual([]);
  });

  it("tunggu lama: amber sejak 30 menit, rose sejak 60 menit dan hanya menghitung yang lewat 60", () => {
    const [a] = cari([rec("MenungguPoli", { task: [[3, 30]] })]);
    expect(a).toMatchObject({ jenis: "tungguLama", nada: "amber", batas: 30, n: 1 });
    const [b] = cari([rec("MenungguPoli", { task: [[3, 45]] }), rec("MenungguFarmasi", { task: [[5, 75]] })]);
    expect(b).toMatchObject({ jenis: "tungguLama", nada: "rose", batas: 60, n: 1, terlama: { menit: 75 } });
  });

  it("kiriman BPJS: gagal rose, antre amber, yang datanya belum lengkap diabaikan", () => {
    const gagal = rec("Selesai", { task: [[3, 60, "gagal"], [4, 50, "pending"]] });
    const antre = rec("Selesai", { task: [[3, 60, "pending"]] });
    const belumLengkap = rec("DipanggilAdmisi", { poli: "", dokter: "", task: [[1, 5, "pending"]] });
    expect(cari([gagal, antre])).toMatchObject([{ jenis: "kirimBpjs", nada: "rose", gagal: 1, antre: 2, nomor: [gagal.nomorAntrean] }]);
    expect(cari([antre])).toMatchObject([{ nada: "amber", gagal: 0, antre: 1, nomor: [antre.nomorAntrean] }]);
    expect(cari([belumLengkap])).toEqual([]);
  });

  it("loket tutup yang masih punya antrean; semua tutup = anjungan berhenti", () => {
    const di = rec("MenungguAdmisi", { loket: A });
    expect(cari([di], pos("A"))).toMatchObject([{ jenis: "loketTutup", loket: [{ nama: "Loket 1", huruf: "A", n: 1 }] }]);
    expect(cari([rec("MenungguAdmisi", { loket: B })], pos("A"))).toEqual([]);
    expect(jenis(cari([di], pos("AB")))).toEqual(["tanpaLoket:rose", "loketTutup:amber"]);
  });

  it("dipanggil ulang dan booking yang lewat jamnya; yang mendesak di atas", () => {
    const dipanggil = rec("DipanggilAdmisi", { loket: A });
    const telat = rec("Booked", { estimasiDilayani: lalu(10) });
    const nanti = rec("Booked", { estimasiDilayani: lalu(-10) });
    const lama = rec("MenungguPoli", { task: [[3, 90]] });
    const panggilan = { [dipanggil.kodebooking]: { kodebooking: dipanggil.kodebooking, ...A, calledAt: lalu(1), recalls: 2 } };
    const hasil = cari([dipanggil, telat, nanti, lama], pos(), panggilan);
    expect(jenis(hasil)).toEqual(["tungguLama:rose", "belumDatang:amber", "bookingLewat:amber"]);
    expect(hasil[1]).toMatchObject({ panggilan: [{ kali: 3 }] });
    expect(hasil[2]).toMatchObject({ nomor: [telat.nomorAntrean] });
  });
});

describe("alur pasien", () => {
  it("jumlah per tahap, rincian status, dan batal di luar tahap", () => {
    const a = alurPasien([rec("Booked"), rec("MenungguAdmisi"), rec("DipanggilAdmisi"), rec("DilayaniPoli"), rec("Batal"), rec("TidakHadir")]);
    expect(a.tahap.map((t) => t.n)).toEqual([1, 2, 1, 0, 0]);
    expect(a.tahap[1].rincian).toBe("1 menunggu, 1 dipanggil");
    expect([a.batal, a.total, a.terpadat]).toEqual([2, 6, "admisi"]);
  });

  it("seri di puncak tidak menandai tahap terpadat; booking dan selesai tidak dihitung", () => {
    expect(alurPasien([rec("MenungguAdmisi"), rec("MenungguPoli")]).terpadat).toBeNull();
    expect(alurPasien([rec("Booked"), rec("Booked"), rec("Selesai")]).terpadat).toBeNull();
  });
});

describe("poli hari ini", () => {
  const [SELASA, RABU] = [2, 3];
  const JADWAL = [
    jadwalUji("dr. J", "JAN", [slotUji(RABU, "08:00", "12:00")]),
    jadwalUji("dr. U", "UMU", [slotUji(RABU, "13:00", "15:00")]),
    jadwalUji("dr. T", "THT", [slotUji(RABU, "07:00", "09:00")]),
    jadwalUji("dr. M", "MAT", [slotUji(SELASA, "08:00", "12:00")]),
    jadwalUji("dr. G", "GIG", [slotUji(SELASA, "08:00", "12:00")]),
  ];

  it("praktik hari ini atau punya antrean; yang menunggu di atas, lalu yang sedang praktik", () => {
    const list = [rec("MenungguPoli", { kodepoli: "MAT", task: [[3, 15]] }), rec("DilayaniPoli"), rec("Booked"), rec("Batal")];
    const hasil = poliHariIni(list, JADWAL, KINI);
    expect(hasil.map((p) => [p.kode, p.menunggu, p.praktik.keadaan])).toEqual([
      ["MAT", 1, "tidakAda"],
      ["JAN", 0, "berlangsung"],
      ["UMU", 0, "akan"],
      ["THT", 0, "selesai"],
    ]);
    expect(hasil[1]).toMatchObject({ dilayani: 1, terpakai: 2, kuota: 30, praktik: { dokter: 1, sampai: "12:00" } });
    expect(hasil[0]).toMatchObject({ terlama: 15, terpakai: 1, kuota: 0 });
  });

  it("dokter cuti tidak dihitung praktik", () => {
    const cuti = jadwalUji("dr. J", "JAN", [slotUji(RABU, "08:00", "12:00")], { status: "Cuti" });
    expect(poliHariIni([], [cuti], KINI)).toEqual([]);
  });

  it("poliklinik yang belum terdaftar di antrean tidak ditampilkan", () => {
    const poli = { locationId: "r", nama: "Gizi", kode: null, terimaAntrean: false };
    expect(poliHariIni([], [jadwalUji("dr. G", "GIZ", [slotUji(RABU, "08:00", "12:00")], { poli })], KINI)).toEqual([]);
  });
});

describe("loket admisi", () => {
  it("panggilan mengikuti loket yang memanggil, bukan loket nomornya", () => {
    const milikB = rec("DipanggilAdmisi", { loket: B, nomorAntrean: "B-01" });
    const list = [milikB, rec("MenungguAdmisi", { loket: A, createdAt: lalu(8) }), rec("MenungguAdmisi", { loket: A, createdAt: lalu(3) }), rec("MenungguAdmisi")];
    const panggilan = { [milikB.kodebooking]: { kodebooking: milikB.kodebooking, ...A, calledAt: lalu(1), recalls: 0 } };
    const hasil = loketHariIni(list, pos("B"), panggilan, KINI.getTime());
    expect(hasil.pos[0].loket.map((l) => [l.huruf, l.menunggu, l.terlama, l.dipanggil, l.tutup])).toEqual([
      ["A", 2, 8, ["B-01"], false],
      ["B", 0, null, [], true],
    ]);
    expect(hasil.tanpaLoket).toBe(1);
    expect(loketHariIni([milikB], pos(), {}, KINI.getTime()).pos[0].loket[1].dipanggil).toEqual(["B-01"]);
  });
});
