import { describe, expect, it } from "vitest";
import type { JadwalAnjunganDTO, SlotAnjunganDTO, TiketDTO } from "@/lib/schemas/antrean/anjungan";
import { ATURAN_APM_BAWAAN, bacaAturanApm } from "./aturApmStore";
import { kodeDariQr, lahirDariKetikan, maskTanggal, namaTersamar, normalKode } from "./isian";
import { cariPilihan, identitasDari, poliBuka, sisaPoli, sisaSlot, slotTersedia } from "./rencana";
import {
  arahanFarmasi,
  arahanTiket,
  labelNomor,
  perkiraanLayan,
  rincianFarmasi,
  rincianTiket,
  sebutPoli,
} from "./tiket";

const KINI = new Date(2026, 11, 22, 9);

const LOKET = { jenis: "Loket", nama: "Loket 1", pos: "Admisi Rawat Jalan" } as const;
const POLI = { jenis: "Poli", nama: "Poli Jantung", pos: null } as const;

const tiket = (ubah: Partial<TiketDTO> = {}): TiketDTO => ({
  kodebooking: "20261222J101",
  nomor: "JAN-03",
  tanggal: "2026-12-22",
  jenisPasien: "Lama",
  caraBayar: "BPJS",
  status: "MenungguAdmisi",
  nama: "Joko P.",
  poli: "Poli Jantung",
  dokter: "dr. A",
  jamPraktik: { mulai: "08:00", selesai: "12:00" },
  estimasiAt: null,
  tujuan: LOKET,
  diDepan: 2,
  ...ubah,
});

const nomorLoket = (ubah: Partial<TiketDTO> = {}) =>
  tiket({ jenisPasien: "Baru", nama: null, poli: null, dokter: null, jamPraktik: null, ...ubah });

const slot = (slotId: string, sisaJkn: number, sisaNonJkn: number): SlotAnjunganDTO => ({
  slotId,
  dokter: `dr. ${slotId}`,
  jamMulai: "08:00",
  jamSelesai: "12:00",
  sisaJkn,
  sisaNonJkn,
  estimasiAt: "2026-12-22T02:00:00.000Z",
});

const JADWAL: JadwalAnjunganDTO[] = [
  { poliId: "p1", kode: "JAN", nama: "Poli Jantung", slots: [slot("a", 0, 4), slot("b", 3, 2)] },
  { poliId: "p2", kode: "MAT", nama: "Poli Mata", slots: [] },
];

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
});

describe("tampilan nomor dan nama", () => {
  it("menormalkan kode booking", () => {
    expect(normalKode(" 20261222-j101 ")).toBe("20261222J101");
  });

  it("menyamarkan nama belakang", () => {
    expect(namaTersamar("Bambang Sutrisno")).toBe("Bambang S.");
    expect(namaTersamar("  Nadia ")).toBe("Nadia");
  });

  it("menyebut poliklinik tanpa mengulang kata poli atau klinik", () => {
    expect(["Jantung", "Poli Mata", "Klinik MCU"].map(sebutPoli)).toEqual(["Poli Jantung", "Poli Mata", "Klinik MCU"]);
  });
});

describe("identitas dari nomor yang diketik", () => {
  it("jenisnya ditentukan dari jumlah angka", () => {
    const jenis = (panjang: number) => identitasDari("1".repeat(panjang), "1990-01-01")?.jenis;
    expect([5, 6, 8, 12, 13, 14, 16].map(jenis)).toEqual([undefined, "noRm", "noRm", "noRm", "kartu", undefined, "nik"]);
  });
});

describe("pilihan poliklinik dan dokter", () => {
  it("sisa nomor mengikuti penjamin", () => {
    expect(sisaSlot(JADWAL[0].slots[0], "BPJS")).toBe(0);
    expect(sisaPoli(JADWAL[0], "BPJS")).toBe(3);
    expect(sisaPoli(JADWAL[0], "Umum")).toBe(6);
    expect(slotTersedia(JADWAL[0], "BPJS").map((s) => s.slotId)).toEqual(["b"]);
    expect(slotTersedia(undefined, "BPJS")).toEqual([]);
  });

  it("poliklinik tanpa jadwal tidak ditawarkan", () => {
    expect(poliBuka(JADWAL).map((p) => p.kode)).toEqual(["JAN"]);
  });

  it("menemukan poliklinik dari jadwal yang dipilih", () => {
    expect(cariPilihan(JADWAL, "b")).toMatchObject({ poli: { kode: "JAN" }, slot: { slotId: "b" } });
    expect(cariPilihan(JADWAL, "z")).toBeNull();
    expect(cariPilihan(JADWAL, null)).toBeNull();
  });
});

describe("arahan tiket", () => {
  it("nomor loket pasien baru menyebut loket dan yang perlu disiapkan", () => {
    const { tujuan, judul, isi } = arahanTiket(nomorLoket());
    expect(tujuan).toBe("loket");
    expect(judul).toBe("Tunggu dipanggil di Loket 1");
    expect(isi).toContain("membantu memilih poliklinik. Siapkan KTP, kartu BPJS");
    expect(arahanTiket(nomorLoket({ caraBayar: "Umum" })).isi).toMatch(/Siapkan KTP\.$/);
  });

  it("pasien lama yang harus lewat loket tahu sebabnya", () => {
    expect(arahanTiket(tiket()).isi).toContain("memeriksa rujukan Anda sebelum Anda ke Poli Jantung");
    expect(arahanTiket(tiket({ caraBayar: "Umum" })).isi).toContain("melengkapi data Anda sebelum Anda ke Poli Jantung");
    expect(arahanTiket(tiket({ status: "DipanggilAdmisi" })).judul).toBe("Segera ke Loket 1");
  });

  it("mengikuti tahap antrean sesudah loket", () => {
    const judul = (ubah: Partial<TiketDTO>) => arahanTiket(tiket(ubah)).judul;
    expect(judul({ status: "MenungguPoli", tujuan: POLI })).toBe("Langsung ke ruang tunggu Poli Jantung");
    expect(judul({ status: "DipanggilPoli", tujuan: POLI })).toBe("Segera ke Poli Jantung");
    const farmasi = (jenis: "AnjunganFarmasi" | "Farmasi") => ({ jenis, nama: "Farmasi", pos: null });
    expect(judul({ status: "MenungguFarmasi", tujuan: farmasi("AnjunganFarmasi") })).toBe("Ambil nomor di anjungan farmasi");
    expect(judul({ status: "MenungguFarmasi", tujuan: farmasi("Farmasi") })).toBe("Tunggu di ruang tunggu farmasi");
    expect(arahanFarmasi("DipanggilFarmasi").judul).toBe("Segera ke loket farmasi");
    expect(judul({ status: "Selesai", tujuan: null })).toBe("Kunjungan ini sudah selesai");
  });
});

describe("isi tiket", () => {
  it("data yang belum ada tidak ditampilkan", () => {
    expect(rincianTiket(nomorLoket())).toEqual([
      ["Loket", "Loket 1, Admisi Rawat Jalan"],
      ["Nama", "Pasien baru"],
      ["Tanggal", "22 Desember 2026"],
      ["Penjamin", "BPJS Kesehatan"],
      ["Kode booking", nomorLoket().kodebooking],
    ]);
  });

  it("jadwal menyebut tanggal dan jam praktik", () => {
    expect(Object.fromEntries(rincianTiket(tiket({ tujuan: POLI })))).toEqual({
      Nama: "Joko P.",
      Poliklinik: "Poli Jantung",
      Dokter: "dr. A",
      Jadwal: "22 Desember 2026, 08.00–12.00",
      Penjamin: "BPJS Kesehatan",
      "Kode booking": "20261222J101",
    });
  });

  it("tiket farmasi menyebut poli asal, dokter, dan kode booking", () => {
    const farmasi = { ...tiket(), nomor: "FA-001", poli: "Poli Jantung", dokter: null, diDepan: 2, sudahAda: false };
    expect(rincianFarmasi(farmasi)).toEqual([
      ["Nama", "Joko P."],
      ["Poliklinik", "Poli Jantung"],
      ["Tanggal", "22 Desember 2026"],
      ["Kode booking", "20261222J101"],
    ]);
  });

  it("nama pos yang sama dengan loketnya disebut sekali", () => {
    const pos = (nama: string | null) => rincianTiket(nomorLoket({ tujuan: { ...LOKET, pos: nama } }))[0][1];
    expect(pos("Loket 1 Lobi")).toBe("Loket 1 Lobi");
    expect(pos(null)).toBe("Loket 1");
  });

  it("nama loket hanya menempel pada nomor milik loket", () => {
    expect(labelNomor(nomorLoket())).toBe("Nomor antrean Loket 1");
    expect(labelNomor(tiket())).toBe("Nomor antrean");
  });

  it("perkiraan jam yang sudah lewat tidak ditampilkan", () => {
    const waktu = "2026-12-22T02:00:00.000Z";
    expect(perkiraanLayan(waktu, Date.parse(waktu) - 1)).toBe(Date.parse(waktu));
    expect(perkiraanLayan(waktu, Date.parse(waktu))).toBeNull();
    expect(perkiraanLayan(null, 0)).toBeNull();
  });
});

describe("kode dari QR", () => {
  it("membaca kode booking apa adanya atau berpemisah", () => {
    expect(kodeDariQr("20261224A001")).toBe("20261224A001");
    expect(kodeDariQr(" 20261224-a001 ")).toBe("20261224A001");
  });

  it("menolak QR lain: tautan, isi terlalu pendek, atau terlalu panjang", () => {
    expect(kodeDariQr("https://contoh.id/20261224A001")).toBeNull();
    expect(kodeDariQr('{"kode":"20261224A001"}')).toBeNull();
    expect(kodeDariQr("A001")).toBeNull();
    expect(kodeDariQr("A".repeat(33))).toBeNull();
    expect(kodeDariQr("")).toBeNull();
  });
});

describe("pengaturan anjungan", () => {
  it("nilai rusak kembali ke bawaan", () => {
    expect(bacaAturanApm(null)).toEqual(ATURAN_APM_BAWAAN);
    expect(bacaAturanApm("{rusak")).toEqual(ATURAN_APM_BAWAAN);
    expect(bacaAturanApm('{"cetakOtomatis":"ya","lebar":100,"kamera":"atas"}')).toEqual(ATURAN_APM_BAWAAN);
  });

  it("struk dicetak otomatis kecuali petugas mematikannya", () => {
    expect(ATURAN_APM_BAWAAN.cetakOtomatis).toBe(true);
    expect(bacaAturanApm('{"lebar":58}')).toEqual({ ...ATURAN_APM_BAWAAN, lebar: 58 });
    expect(bacaAturanApm('{"cetakOtomatis":false,"lebar":58}')).toEqual({ ...ATURAN_APM_BAWAAN, cetakOtomatis: false, lebar: 58 });
    expect(bacaAturanApm('{"kamera":"mati"}')).toEqual({ ...ATURAN_APM_BAWAAN, kamera: "mati" });
  });
});
