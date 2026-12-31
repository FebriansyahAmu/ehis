import { describe, expect, it } from "vitest";
import type { BpjsData } from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import type { PatientMaster } from "@/lib/data";
import type { KunjunganForm, LangkahDaftar } from "./config";
import {
  galatLangkah, gantiJenis, gantiUnit, isianAwal, jagaKelas, pakaiPeserta, potret, pulihkan, subjekDaftar, turunkan,
  turunkanSep, type IsianDaftar, type KonteksDaftar,
} from "./isianDaftar";

const KINI = { ymd: "2026-12-25", hm: "09:00" };
const PADA = new Date(2026, 11, 25, 8, 30).getTime();
const KEMARIN = new Date(2026, 11, 24, 16, 0).getTime();

const pasien = {
  id: "p1", noRM: "26120001", name: "Pasien Uji", noHp: "0812", penjamin: { tipe: "BPJS_PBI", nama: "BPJS", kelas: "2" },
} as unknown as PatientMaster;

const peserta: BpjsData = {
  noKartu: "0001234567890", nama: "Pasien Uji", nik: "", kelas: "Kelas II", status: "Aktif", jenis: "PBI", fktp: "Klinik", berlakuSd: "",
};

const konteks = (lain: Partial<KonteksDaftar> = {}): KonteksDaftar => ({
  patient: pasien, petugas: "Petugas", batas: { mulaiBesok: false }, ...lain,
});

const isi = (form: Partial<KunjunganForm> = {}, lain: Partial<IsianDaftar> = {}): IsianDaftar => {
  const awal = isianAwal(konteks());
  return {
    ...awal,
    ...lain,
    form: { ...awal.form, tanggal: KINI.ymd, jam: "08:30", poli: "Poli Dalam", poliRuanganId: "l1", dpjpId: "d1", dpjpNama: "dr. A", ...form },
  };
};

const draf = (isian: IsianDaftar, langkah: LangkahDaftar = "kunjungan", pada = PADA, kodebooking?: string) => ({
  pada, isi: { isian, langkah, kodebooking },
});

describe("turunkan", () => {
  it("menyusun langkah menurut penjamin, unit, dan waktu", () => {
    expect(turunkan(isi()).langkah).toEqual(["kunjungan", "penjamin", "rujukan", "sep", "periksa"]);
    expect(turunkan(isi({ unit: "IGD" })).langkah).toEqual(["kunjungan", "penjamin", "sep", "periksa"]);
    expect(turunkan({ ...isi(), terbitSep: false }).langkah).toEqual(["kunjungan", "penjamin", "rujukan", "periksa"]);
    expect(turunkan(gantiJenis(isi(), "umum", "BPJS_PBI")).langkah).toEqual(["kunjungan", "penjamin", "periksa"]);
    expect(turunkan(isi({ tanggal: "2999-01-01" }))).toMatchObject({ booking: true, adaSep: false });
  });

  it("menandai kamar yang berbeda dari hak kelas", () => {
    expect(turunkan(isi({ unit: "Rawat Inap", kelasKamar: "Kelas_1" })).kelasBeda).toBe(true);
    expect(turunkan(isi({ unit: "Rawat Inap", kelasKamar: "Kelas_2" })).kelasBeda).toBe(false);
  });
});

describe("perubahan isian", () => {
  it("ganti unit mengosongkan pilihan unit lama tetapi menyimpan keluhan", () => {
    const { form } = isi({ unit: "IGD", triase: 2, triaseId: "t1", triaseKet: "P2", keluhan: "Sesak" });
    expect(gantiUnit(form, "Rawat Jalan", false, KINI)).toMatchObject({
      unit: "Rawat Jalan", keluhan: "Sesak", caraMasuk: "Datang sendiri", triase: null, triaseId: undefined, dpjpId: "", poli: "",
    });
  });

  it("peserta mengisi tipe penjamin, hak kelas, dan data SEP", () => {
    const hasil = pakaiPeserta(isi(), { ...peserta, jenis: "Non-PBI", kelas: "Kelas I" });
    expect(hasil.penjamin).toMatchObject({ tipe: "BPJS_Non_PBI", kelas: "1" });
    expect(hasil.sep).toMatchObject({ noKartu: peserta.noKartu, klsRawatHak: "1" });
  });

  it("keputusan kelas gugur saat kamar berganti", () => {
    const lama = isi({ unit: "Rawat Inap", kelasKamar: "Kelas_1" }, { kelas: { titipan: true, alasan: "Penuh" } });
    expect(jagaKelas(lama, { ...lama, form: { ...lama.form, keluhan: "Demam" } }).kelas).not.toBeNull();
    expect(jagaKelas(lama, { ...lama, form: { ...lama.form, kelasKamar: "VIP" } }).kelas).toBeNull();
  });

  it("data SEP mengikuti kunjungan dan rujukan", () => {
    const rujukan = { source: "masuk", noRujukan: "R1", diagnosa: { code: "I10", name: "Hipertensi" }, ppkRujukan: "F1", asalRujukan: "1" } as const;
    expect(turunkanSep(isi({}, { rujukan })).sep).toMatchObject({
      jnsPelayanan: "2", poliTujuan: "Poli Dalam", noRujukan: "R1", ppkRujukan: "F1", diagAwal: "I10",
    });
    expect(turunkanSep(isi({ unit: "Rawat Inap" })).sep).toMatchObject({ jnsPelayanan: "1", poliTujuan: "", asalRujukan: "2" });
  });

  it("isian awal dari SPRI membawa nomor dan diagnosa", () => {
    const awal = isianAwal(konteks({ spri: { nama: "dr. A", noReferensi: "SP1", diagKode: "J18", diagNama: "Pneumonia" } }));
    expect(awal.sep).toMatchObject({ skdpNoSurat: "SP1", diagAwal: "J18" });
    expect(subjekDaftar("p1", "s1")).not.toBe(subjekDaftar("p1", null));
  });

  it("bed yang sudah ditempati sejak dari IGD langsung terpilih, juga di isian yang tersimpan sebelumnya", () => {
    const bed = { ruanganId: "r-icu", ruanganNama: "ICU", kelas: "ICU" as const, bedId: "b-2", bedKode: "ICU-2" };
    const denganBed = konteks({ initial: { unit: "Rawat Inap" }, spri: { nama: "dr. A", bed } });
    const letak = { ruanganId: "r-icu", ruanganNama: "ICU", kelasKamar: "ICU", bedId: "b-2", bedNama: "ICU-2" };
    expect(isianAwal(denganBed).form).toMatchObject(letak);
    const lama = draf(isi({ unit: "Rawat Inap", ruanganId: "r-1", bedId: "b-9", dpjpId: "d1" }));
    expect(pulihkan(lama, denganBed, KINI).isian.form).toMatchObject({ ...letak, dpjpId: "" });
    const sama = draf(isi({ unit: "Rawat Inap", ...letak, kelasKamar: "ICU", dpjpId: "d1" }));
    expect(pulihkan(sama, denganBed, KINI).isian.form.dpjpId).toBe("d1");
    expect(pulihkan(draf(isi({ unit: "IGD", ruanganId: "r-igd" })), denganBed, KINI).isian.form.ruanganId).toBe("r-igd");
  });

  it("potret mengabaikan penanda dokter poli", () => {
    expect(potret(isi({ dokterPoliAda: true }))).toBe(potret(isi()));
    expect(potret(isi({ keluhan: "Batuk" }))).not.toBe(potret(isi()));
  });
});

describe("galatLangkah", () => {
  it("menyebut isian yang belum lengkap secara berurutan", () => {
    expect(galatLangkah("kunjungan", isi({ jam: "", poli: "" }), konteks())).toEqual(["jam", "poli"]);
    expect(galatLangkah("kunjungan", isi({ dpjpId: "" }), konteks({ kodebooking: "K1" }))).toEqual(["dpjp"]);
    expect(galatLangkah("penjamin", isi(), konteks())).toEqual(["kartu"]);
    expect(galatLangkah("rujukan", isi(), konteks())).toEqual(["rujukan"]);
  });

  it("meminta alasan titipan sebelum dikirim", () => {
    const beda = isi({ unit: "Rawat Inap", kelasKamar: "Kelas_1" });
    expect(galatLangkah("periksa", beda, konteks())).toEqual(["kelas"]);
    expect(galatLangkah("periksa", { ...beda, kelas: { titipan: true, alasan: " " } }, konteks())).toEqual(["alasanTitipan"]);
    expect(galatLangkah("periksa", { ...beda, kelas: { titipan: false } }, konteks())).toEqual([]);
  });
});

describe("pulihkan", () => {
  it("kembali ke langkah terakhir bila isian sebelumnya masih lengkap", () => {
    const isian = isi({}, { peserta });
    expect(pulihkan(draf(isian, "rujukan"), konteks(), KINI)).toEqual({ isian, langkah: "rujukan" });
  });

  it("berhenti di langkah pertama yang belum lengkap", () => {
    expect(pulihkan(draf(isi({}, { peserta }), "periksa"), konteks(), KINI).langkah).toBe("rujukan");
  });

  it("isian dari hari lain memakai waktu baru dan meminta cek kepesertaan lagi", () => {
    const hasil = pulihkan(draf(isi({ tanggal: "2026-12-24", jam: "16:00" }, { peserta }), "rujukan", KEMARIN), konteks(), KINI);
    expect(hasil.isian.form).toMatchObject({ tanggal: "2026-12-25", jam: "09:00", poli: "Poli Dalam" });
    expect(hasil.isian.peserta).toBeNull();
    expect(hasil.langkah).toBe("kunjungan");
  });

  it("booking hari lain tetap memakai tanggal yang dipilih", () => {
    const hasil = pulihkan(draf(isi({ tanggal: "2027-01-05" }), "penjamin"), konteks(), KINI);
    expect(hasil.isian.form.tanggal).toBe("2027-01-05");
    expect(hasil.langkah).toBe("penjamin");
  });

  it("nomor antrean yang baru mengganti poli dan dokter, isian lain tetap", () => {
    const initial = { unit: "Rawat Jalan", poli: "Poli Anak", poliRuanganId: "l2", dpjpId: "d2", dpjpNama: "dr. B" } as const;
    const lama = isi({ unit: "IGD", keluhan: "Demam" }, { peserta });
    const hasil = pulihkan(draf(lama, "penjamin"), konteks({ kodebooking: "K2", initial }), KINI);
    expect(hasil.isian.form).toMatchObject({ ...initial, tanggal: KINI.ymd, keluhan: "Demam" });
    expect(hasil.isian.peserta).toEqual(peserta);
    expect(hasil.langkah).toBe("kunjungan");
  });

  it("nomor antrean untuk poli lain tanpa dokter melepas dokter dan paket poli lama", () => {
    const lama = isi({ poli: "Poli Dalam", poliRuanganId: "l1", dpjpId: "d1", dpjpNama: "dr. A", paketId: "p1", dokterPoliAda: true });
    const dariNomor = (poliRuanganId: string) =>
      pulihkan(draf(lama, "penjamin"), konteks({ kodebooking: "K2", initial: { poli: "Poli Tujuan", poliRuanganId } }), KINI).isian.form;
    expect(dariNomor("l2")).toMatchObject({ poliRuanganId: "l2", dpjpId: "", dpjpNama: "", paketId: undefined, dokterPoliAda: undefined });
    expect(dariNomor("l1")).toMatchObject({ poliRuanganId: "l1", dpjpId: "d1", paketId: "p1" });
  });

  it("nomor antrean yang sama tidak menimpa pilihan petugas", () => {
    const isian = isi({ poli: "Poli Saraf" }, { peserta });
    const hasil = pulihkan(draf(isian, "penjamin", PADA, "K1"), konteks({ kodebooking: "K1", initial: { poli: "Poli Anak" } }), KINI);
    expect(hasil).toEqual({ isian, langkah: "penjamin" });
  });

  it("unit dikunci ke rawat jalan mulai besok selama ada kunjungan berjalan", () => {
    const batas = { mulaiBesok: true, alasanUnitTerkunci: "Kunjungan masih berjalan" };
    const hasil = pulihkan(draf(isi({ unit: "Rawat Inap" }), "penjamin"), konteks({ batas }), KINI);
    expect(hasil.isian.form).toMatchObject({ unit: "Rawat Jalan", tanggal: "2026-12-26" });
    expect(hasil.langkah).toBe("kunjungan");
  });
});
