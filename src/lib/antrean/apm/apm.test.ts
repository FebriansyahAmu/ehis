import { describe, expect, it } from "vitest";
import type { AntreanRecord } from "../types";
import { ATURAN_APM_BAWAAN, bacaAturanApm } from "./aturApmStore";
import { lahirDariKetikan, maskTanggal, namaTersamar, normalKode, tanggalDariData } from "./isian";
import {
  adaKuota, dasarBerlaku, dasarDipakai, gantiPenjamin, perluPilihRujukan, pilihDokter, pilihTujuan, rencanaAwal, cariDokter,
  type Dasar, type PasienAnjungan,
} from "./rencana";
import { antreanPasien, arahanTiket, jamPraktik, orangDiDepan, periksaBooking, perkiraanLayan } from "./tiket";

const KINI = new Date(2026, 11, 22, 9);
const HARI_INI = "22 Desember 2026";

function rec(ubah: Partial<AntreanRecord> = {}): AntreanRecord {
  return {
    kodebooking: "20261222J101", tanggal: HARI_INI, jenisPasien: "Lama", sumber: "MJKN", caraBayar: "BPJS",
    pasien: { nama: "Joko Prasetyo" }, noRujukan: "R1", poli: "Jantung", dokter: "dr. A", nomorAntrean: "JAN-03",
    angkaAntrean: 3, status: "Booked", tasks: [], createdAt: 0, ...ubah,
  };
}

describe("isian tanggal lahir", () => {
  it("garis miring mengikuti angka dan bisa dihapus mundur", () => {
    expect(maskTanggal("12")).toBe("12");
    expect(maskTanggal("120")).toBe("12/0");
    expect(maskTanggal("12/")).toBe("12");
    expect(maskTanggal("12031968999")).toBe("12/03/1968");
  });

  it("menolak tanggal yang tidak ada, belum lengkap, atau di masa depan", () => {
    expect(lahirDariKetikan("12/03/1968", KINI)).toBe("1968-03-12");
    expect(lahirDariKetikan("29/02/2024", KINI)).toBe("2024-02-29");
    expect(lahirDariKetikan("31/02/1990", KINI)).toBeNull();
    expect(lahirDariKetikan("12/03/196", KINI)).toBeNull();
    expect(lahirDariKetikan("23/12/2026", KINI)).toBeNull();
    expect(lahirDariKetikan("22/12/2026", KINI)).toBe("2026-12-22");
  });

  it("membaca tanggal lahir data pasien dalam bentuk ISO maupun teks", () => {
    expect(tanggalDariData("12 Maret 1971")).toBe("1971-03-12");
    expect(tanggalDariData("1971-03-12")).toBe("1971-03-12");
    expect(tanggalDariData("tidak tahu")).toBeNull();
    expect(tanggalDariData(undefined)).toBeNull();
  });
});

describe("tampilan nomor dan nama", () => {
  it("menormalkan kode booking", () => {
    expect(normalKode(" 20261222-j101 ")).toBe("20261222J101");
  });

  it("menyamarkan nama belakang", () => {
    expect(namaTersamar("Bambang Sutrisno")).toBe("Bambang S.");
    expect(namaTersamar("  Nadia ")).toBe("Nadia");
  });
});

describe("periksaBooking", () => {
  const cari = (r: AntreanRecord, kode = "20261222j101") => periksaBooking(kode, [r], HARI_INI).jenis;

  it("menerima kode apa pun bentuk ketikannya", () => {
    expect(cari(rec())).toBe("siap");
    expect(cari(rec({ kodebooking: "SEED-INT-018", status: "MenungguPoli" }), "seedint018")).toBe("sudahCheckin");
    expect(cari(rec(), "20261222J999")).toBe("tidakDitemukan");
  });

  it("menolak kode batal, selesai, dan tanggal lain", () => {
    expect(cari(rec({ status: "Batal" }))).toBe("batal");
    expect(cari(rec({ status: "TidakHadir" }))).toBe("batal");
    expect(cari(rec({ status: "Selesai" }))).toBe("selesai");
    expect(periksaBooking("20261222J101", [rec({ tanggal: "23 Desember 2026" })], HARI_INI)).toEqual({
      jenis: "tanggalLain", tanggal: "23 Desember 2026",
    });
  });
});

describe("antrean milik pasien", () => {
  const punya = (ubah: Partial<AntreanRecord>) => rec({ pasien: { nama: "Joko", nik: "7172" }, ...ubah });

  it("booking yang belum check-in didahulukan, yang batal atau selesai diabaikan", () => {
    const aktif = punya({ kodebooking: "A", status: "MenungguPoli" });
    const booking = punya({ kodebooking: "B" });
    expect(antreanPasien("7172", [aktif, booking], HARI_INI)?.kodebooking).toBe("B");
    expect(antreanPasien("7172", [aktif], HARI_INI)?.kodebooking).toBe("A");
    expect(antreanPasien("7172", [punya({ status: "Batal" }), punya({ status: "Selesai" })], HARI_INI)).toBeUndefined();
    expect(antreanPasien("7172", [punya({ tanggal: "23 Desember 2026" })], HARI_INI)).toBeUndefined();
    expect(antreanPasien("9999", [aktif, booking], HARI_INI)).toBeUndefined();
  });

  it("menghitung orang yang lebih dulu menunggu di loket yang sama", () => {
    const loket = (kodebooking: string, createdAt: number, status: AntreanRecord["status"] = "MenungguAdmisi", kode = "RJ-01") =>
      rec({ kodebooking, createdAt, status, loket: { pos: "RJ", loket: kode } });
    const saya = loket("A3", 30);
    expect(orangDiDepan(saya, [loket("A1", 10, "DipanggilAdmisi"), loket("A2", 20), loket("B1", 5, "MenungguAdmisi", "RJ-02"), saya, loket("A4", 40)])).toBe(1);
  });
});

describe("rencana kunjungan pasien lama", () => {
  const PAGI = new Date(2026, 11, 22, 8);
  const rujukan = (poliKode: string, tanggal = "2027-01-20"): Dasar => ({ jenis: "rujukan", nomor: `R-${poliKode}`, poliKode, asal: "Puskesmas", tanggal });
  const kontrol: Dasar = { jenis: "kontrol", nomor: "K-1", poliKode: "JAN", kodeDokter: "D-JAN-2", tanggal: "2026-12-22" };
  const pasien = (dasar: Dasar[] = [], aktif = true): PasienAnjungan => ({
    noRM: "RM-1", nik: "1", nama: "Siti", tglLahir: "1990-01-01", kontak: "", bpjs: { noKartu: "0001", aktif }, dasar,
  });

  it("surat kontrol hanya di harinya, rujukan sampai habis berlaku", () => {
    const daftar = [rujukan("INT"), rujukan("PAR", "2026-12-21"), rujukan("SAR", "2026-12-22"), kontrol, { ...kontrol, nomor: "K-2", tanggal: "2026-12-23" }];
    expect(dasarBerlaku(daftar, "2026-12-22").map((d) => d.nomor)).toEqual(["K-1", "R-INT", "R-SAR"]);
  });

  it("surat kontrol mengisi dokternya, rujukan memilihkan dokter yang masih punya kuota", () => {
    expect(rencanaAwal(pasien([kontrol, rujukan("INT")]), PAGI)).toMatchObject({ caraBayar: "BPJS", poliKode: "JAN", kodeDokter: "D-JAN-2", dokterOtomatis: false });
    // Kuota BPJS D-INT-2 penuh.
    expect(rencanaAwal(pasien([rujukan("INT")]), PAGI)).toMatchObject({ poliKode: "INT", kodeDokter: "D-INT-1", dokterOtomatis: true });
    // Satu-satunya dokter ortopedi penuh untuk BPJS.
    expect(rencanaAwal(pasien([rujukan("ORT")]), PAGI)).toMatchObject({ poliKode: "ORT", kodeDokter: null });
  });

  it("rujukan ditanyakan hanya bila lebih dari satu tanpa surat kontrol", () => {
    expect(perluPilihRujukan(pasien([rujukan("INT"), rujukan("SAR")]))).toBe(true);
    expect(perluPilihRujukan(pasien([kontrol, rujukan("SAR")]))).toBe(false);
    expect(perluPilihRujukan(pasien([rujukan("INT")]))).toBe(false);
    expect(perluPilihRujukan(pasien([rujukan("INT"), rujukan("SAR")], false))).toBe(false);
  });

  it("BPJS tidak aktif atau tidak ada: Umum dan poliklinik dipilih sendiri", () => {
    expect(rencanaAwal(pasien([rujukan("INT")], false), PAGI)).toMatchObject({ caraBayar: "Umum", poliKode: null, dasar: null });
    expect(rencanaAwal({ ...pasien(), bpjs: null }, PAGI).caraBayar).toBe("Umum");
  });

  it("dokter yang jam praktiknya sudah lewat tidak dipilihkan selama masih ada yang lain", () => {
    expect(pilihDokter("UMU", "BPJS", PAGI)).toBe("D-UMU-1");
    expect(pilihDokter("UMU", "BPJS", new Date(2026, 11, 22, 15))).toBe("D-UMU-2");
    expect(pilihDokter("PAR", "BPJS", new Date(2026, 11, 22, 20))).toBe("D-PAR-1");
  });

  it("ganti penjamin: surat dilepas selama Umum, dokter pilihan pasien tidak diganti diam-diam", () => {
    const awal = rencanaAwal(pasien([rujukan("INT")]), PAGI);
    const umum = gantiPenjamin(awal, "Umum", PAGI);
    expect(dasarDipakai(umum)).toBeNull();
    expect(dasarDipakai(gantiPenjamin(umum, "BPJS", PAGI))?.nomor).toBe("R-INT");
    // Pasien Umum memilih D-INT-2, yang kuota BPJS-nya penuh.
    const dokter = cariDokter("D-INT-2");
    if (!dokter) throw new Error("dokter contoh hilang");
    const bpjs = gantiPenjamin(pilihTujuan(umum, dokter, pasien([rujukan("INT")])), "BPJS", PAGI);
    expect(bpjs.kodeDokter).toBe("D-INT-2");
    expect(adaKuota(bpjs.kodeDokter, "BPJS")).toBe(false);
  });

  it("pindah poliklinik melepas rujukan lama dan memakai rujukan poli barunya", () => {
    const p = pasien([rujukan("INT"), rujukan("SAR")]);
    const awal = rencanaAwal(p, PAGI);
    const ke = (kode: string) => {
      const d = cariDokter(kode);
      if (!d) throw new Error(kode);
      return pilihTujuan(awal, d, p).dasar?.nomor;
    };
    expect(ke("D-SAR-1")).toBe("R-SAR");
    expect(ke("D-MAT-1")).toBeUndefined();
    expect(ke("D-INT-1")).toBe("R-INT");
  });
});

describe("arahan tiket", () => {
  it("BPJS tanpa rujukan diarahkan ke loket admisi, bukan langsung ke poli", () => {
    expect(arahanTiket(rec({ status: "MenungguPoli" })).judul).toBe("Langsung ke ruang tunggu Poli Jantung");
    expect(arahanTiket(rec({ status: "MenungguPoli", poli: "Poli Umum" })).judul).toBe("Langsung ke ruang tunggu Poli Umum");
    expect(arahanTiket(rec({ status: "MenungguPoli", noRujukan: undefined })).tujuan).toBe("admisi");
    expect(arahanTiket(rec({ status: "MenungguPoli", noRujukan: undefined, caraBayar: "Umum" })).tujuan).toBe("poli");
    expect(arahanTiket(rec({ status: "MenungguAdmisi", jenisPasien: "Baru" })).tujuan).toBe("admisi");
  });

  it("nomor loket pasien baru menyebut yang perlu disiapkan", () => {
    const loket = { status: "MenungguAdmisi", jenisPasien: "Baru", poli: "", dokter: "", noRujukan: undefined } as const;
    expect(arahanTiket(rec(loket)).isi).toContain("membantu memilih poliklinik. Siapkan KTP, kartu BPJS, dan surat rujukan.");
    expect(arahanTiket(rec({ ...loket, caraBayar: "Umum" })).isi).toMatch(/Siapkan KTP\.$/);
    expect(arahanTiket(rec(loket), "Loket 2").judul).toBe("Tunggu dipanggil di Loket 2");
    expect(arahanTiket(rec({ status: "MenungguAdmisi", jenisPasien: "Baru" })).isi).toContain("Siapkan KTP dan kartu BPJS.");
  });

  it("perkiraan jam yang sudah lewat tidak ditampilkan", () => {
    expect(perkiraanLayan(rec({ estimasiDilayani: 200 }), 100)).toBe(200);
    expect(perkiraanLayan(rec({ estimasiDilayani: 100 }), 100)).toBeNull();
    expect(perkiraanLayan(rec(), 100)).toBeNull();
  });

  it("jam praktik ditulis dengan titik seperti jam di layar", () => {
    expect(jamPraktik("D-INT-1")).toBe("08.00–12.00");
    expect(jamPraktik("tidak-ada")).toBeNull();
  });
});

describe("pengaturan anjungan", () => {
  it("nilai rusak kembali ke bawaan", () => {
    expect(bacaAturanApm(null)).toEqual(ATURAN_APM_BAWAAN);
    expect(bacaAturanApm("{rusak")).toEqual(ATURAN_APM_BAWAAN);
    expect(bacaAturanApm('{"cetakOtomatis":"ya","lebar":100}')).toEqual(ATURAN_APM_BAWAAN);
  });

  it("struk dicetak otomatis kecuali petugas mematikannya", () => {
    expect(ATURAN_APM_BAWAAN.cetakOtomatis).toBe(true);
    expect(bacaAturanApm('{"lebar":58}')).toEqual({ cetakOtomatis: true, lebar: 58 });
    expect(bacaAturanApm('{"cetakOtomatis":false,"lebar":58}')).toEqual({ cetakOtomatis: false, lebar: 58 });
  });
});
