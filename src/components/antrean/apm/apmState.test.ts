import { describe, expect, it } from "vitest";
import type { JadwalAnjunganDTO, PasienAnjunganDTO, TiketDTO } from "@/lib/schemas/antrean/anjungan";
import { AWAL, bukaPasien, bukaTiket, keRencana, langkahLayar, reducer, type Aksi, type ApmState } from "./apmState";

const IDENTITAS = { jenis: "nik", nomor: "1".repeat(16), tanggalLahir: "1990-01-01" } as const;
const SLOT = {
  slotId: "s1",
  dokter: "dr. A",
  jamMulai: "08:00",
  jamSelesai: "12:00",
  sisaJkn: 2,
  sisaNonJkn: 2,
  estimasiAt: "2026-12-22T02:00:00.000Z",
};
const JADWAL: JadwalAnjunganDTO[] = [{ poliId: "p1", kode: "JAN", nama: "Poli Jantung", slots: [SLOT] }];
const GALAT = { pesan: "Kuota habis", takDitemukan: false };

const pasien = (ubah: Partial<PasienAnjunganDTO> = {}): PasienAnjunganDTO => ({
  nama: "Siti A.",
  caraBayar: "BPJS",
  slotKontrolId: null,
  tiket: null,
  menungguObat: null,
  ...ubah,
});
const tiket = (status: TiketDTO["status"]) => ({ kodebooking: "X", status }) as TiketDTO;
const jalan = (...aksi: Aksi[]) => aksi.reduce(reducer, AWAL);
const ke = (layar: ApmState["layar"]): Aksi => ({ type: "ke", layar });
const buka = (s: ApmState, dto = pasien(), jadwal = JADWAL) => reducer(s, bukaPasien(s, IDENTITAS, dto, jadwal));

describe("perpindahan layar anjungan", () => {
  it("Ubah dari Periksa kembali ke Periksa tanpa menumpuk riwayat", () => {
    const tujuan = jalan(ke("cari"), ke("periksa"), ke("tujuan"));
    expect(reducer(tujuan, { type: "mundur" }).layar).toBe("periksa");
    const periksa = reducer(tujuan, ke("periksa"));
    expect(periksa.riwayat).toEqual(["beranda", "cari"]);
    expect(reducer(periksa, { type: "mundur" }).layar).toBe("cari");
  });

  it("isian bertahan saat mundur, dan terhapus begitu sampai di beranda", () => {
    const cari = jalan(ke("cari"), { type: "isi", isian: { kunci: "2025003" } }, ke("periksa"), { type: "mundur" });
    expect(cari.isian.kunci).toBe("2025003");
    expect(reducer(cari, { type: "mundur" })).toEqual(AWAL);
  });
});

describe("sesudah pasien dikenali", () => {
  const cari = jalan(ke("cari"));

  it("tanpa surat kontrol pasien memilih poliklinik, dengan surat kontrol langsung periksa", () => {
    expect(buka(cari)).toMatchObject({ layar: "tujuan", rencana: { caraBayar: "BPJS", slotId: null } });
    expect(buka(cari, pasien({ slotKontrolId: "s1" }))).toMatchObject({ layar: "periksa", rencana: { slotId: "s1" } });
    expect(buka(cari, pasien({ slotKontrolId: "s1" }), [])).toMatchObject({ layar: "tujuan", rencana: { slotId: null } });
  });

  it("pilihan tetap ada saat pasien yang sama maju lagi, dan hilang bila orangnya berbeda", () => {
    const rencana = { caraBayar: "Umum", slotId: "s1" } as const;
    const lagi = reducer({ ...buka(cari), rencana }, { type: "mundur" });
    expect(buka(lagi)).toMatchObject({ layar: "periksa", rencana });
    const lain = bukaPasien(lagi, { ...IDENTITAS, nomor: "2".repeat(16) }, pasien(), JADWAL);
    expect(reducer(lagi, lain)).toMatchObject({ layar: "tujuan", rencana: { caraBayar: "BPJS", slotId: null } });
  });

  it("booking dibuka untuk check-in tanpa sisa data pasien sebelumnya", () => {
    const sebelumnya = reducer(buka(cari), { type: "mundur" });
    expect(buka(sebelumnya, pasien({ tiket: tiket("Booked") }))).toMatchObject({
      layar: "periksa",
      booking: { kodebooking: "X" },
      pasien: null,
      rencana: null,
    });
  });

  it("yang masih menunggu obat melihat nomornya dahulu, lalu bisa memilih poliklinik lain", () => {
    const obat = buka(cari, pasien({ menungguObat: tiket("MenungguFarmasi") }));
    expect(obat).toMatchObject({ layar: "tiket", tiket: { asal: "menungguObat" }, pasien: { nama: "Siti A." } });
    const lanjut = reducer(obat, keRencana(obat));
    expect(lanjut.layar).toBe("tujuan");
    expect(reducer(lanjut, { type: "mundur" }).layar).toBe("tiket");
  });

  it("nomor yang sudah berjalan langsung ditampilkan lagi", () => {
    expect(reducer(cari, bukaTiket(tiket("MenungguPoli")))).toMatchObject({ layar: "tiket", tiket: { asal: "ulang" } });
  });
});

describe("permintaan ke server", () => {
  it("galat hilang begitu pasien mengetik lagi atau berpindah layar", () => {
    const gagal = jalan(ke("cari"), { type: "mulai" }, { type: "gagal", galat: GALAT });
    expect(gagal).toMatchObject({ layar: "cari", sibuk: false, galat: GALAT });
    expect(reducer(gagal, { type: "isi", isian: { kunci: "1" } }).galat).toBeNull();
    expect(reducer(gagal, ke("tujuan")).galat).toBeNull();
    expect(reducer(gagal, { type: "mulai" })).toMatchObject({ sibuk: true, galat: null });
  });

  it("kuota habis memperbarui jadwal tanpa membuang pilihan pasien", () => {
    const periksa = buka(jalan(ke("cari")), pasien({ slotKontrolId: "s1" }));
    const jadwal = [{ ...JADWAL[0], slots: [{ ...SLOT, sisaJkn: 0 }] }];
    expect(reducer(periksa, { type: "jadwalBaru", jadwal, galat: GALAT })).toMatchObject({
      layar: "periksa",
      galat: GALAT,
      pasien: { nama: "Siti A.", jadwal },
      rencana: { slotId: "s1" },
    });
  });
});

describe("penunjuk langkah", () => {
  it("mengikuti jalurnya", () => {
    const label = (...aksi: Aksi[]) => langkahLayar(jalan(...aksi)).map((l) => l.label);
    const booking = bukaTiket(tiket("Booked"));
    expect(label(ke("cari"))).toEqual(["Data pasien", "Poliklinik", "Periksa"]);
    expect(label(ke("cari"), booking)).toEqual(["Data pasien", "Periksa"]);
    expect(label(ke("booking"), booking)).toEqual(["Kode booking", "Periksa"]);
    expect(label(ke("baru"))).toEqual([]);
  });
});
