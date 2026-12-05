// Isi data contoh E-Klaim: 8 kandidat (SEP terbit, belum diklaim) + 17 klaim yang tersebar di semua tahap
// alur iDRG → INA-CBG → final → kirim, termasuk kasus yang perlu ditangani: galat E2006, data basi,
// hasil iDRG tak bisa di-grouping (36…), kode IM tak berlaku sesudah import (E2101), TB tanpa SITB,
// opsi top-up / special CMG, dan status BPJS Pending/Tidak layak.
//
// DATA CONTOH — nama pasien fiktif, kode iDRG/INA-CBG & tarif hanya ilustrasi bentuk (bukan tabel resmi).
// Tanggal relatif terhadap hari ini (lihat klaimBangun.ts).

import type {
  GalatEklaimDTO,
  JenisRawat,
  KandidatDTO,
  KelasHak,
  KlaimDetailDTO,
  KlaimTahap,
  PasienRingkasDTO,
  SitbDTO,
  StatusBpjs,
  StatusBpjsRiwayatDTO,
  TarifRsDTO,
  TarifRsKunci,
} from "@/lib/schemas/eklaim/klaim";
import {
  dataKlaim,
  denganEncounter,
  episodeIgdRi,
  episodeTunggal,
  grouping,
  hariLalu,
  indeksTahap,
  jejakAudit,
  kesiapan,
  koding,
  pasien,
  plusMenit,
  ringkasHasil,
  tarifRs,
  tenggatDari,
  type EpisodeSeed,
  type KodeSeed,
  type KondisiKesiapan,
  type SeedGrouping,
  type SeedIsian,
} from "./klaimBangun";
import { KLINIS_KLAIM, klinisDari, klinisDariKoding } from "./klinisContoh";

const KODER_A = "Rina Kartika";
const KODER_B = "Dimas Prakoso";
const VERIFIKATOR = "Hesti Wulandari";

const LENGKAP: KondisiKesiapan = { nikKoder: true, identitas: true, selesai: true, invoiceFinal: true };

type IsianSeed = Omit<SeedIsian, "jenisRawat" | "kelasHak" | "masukAt" | "pulangAt" | "dpjp" | "noSep" | "noKartuMasked" | "koder">;

const CARA = {
  igd: { kode: "emd", label: "Dari IGD", sumber: "Admisi rawat inap dari IGD (SPRI)" },
  fktp: { kode: "gp", label: "Rujukan FKTP", sumber: "Rujukan masuk asal FKTP" },
  rs: { kode: "hosp-trans", label: "Rujukan RS lain", sumber: "Rujukan masuk asal FKRTL" },
  poli: { kode: "outp", label: "Dari rawat jalan", sumber: "SPRI dari poliklinik" },
} as const;
const PULANG = {
  sembuh: { kode: "1", label: "Atas persetujuan dokter", sumber: "Disposisi · Pulang" },
  rujuk: { kode: "2", label: "Dirujuk", sumber: "Disposisi · Rujuk" },
  aps: { kode: "3", label: "Atas permintaan sendiri", sumber: "Disposisi · APS" },
} as const;

// ── Kandidat ────────────────────────────────────────────────

interface SeedKandidat {
  kunjunganId: string;
  noSep: string;
  pasien: PasienRingkasDTO;
  jenisRawat: JenisRawat;
  episode: EpisodeSeed[];
  dpjp: string;
  kelasHak: KelasHak;
  tarif: number;
  kondisi: KondisiKesiapan;
}

function kandidatDari(s: SeedKandidat): KandidatDTO {
  const masukAt = s.episode[0].masukAt;
  const pulangAt = s.episode.at(-1)?.keluarAt ?? null;
  const tenggat = tenggatDari(pulangAt, masukAt);
  return {
    kunjunganId: s.kunjunganId,
    noSep: s.noSep,
    pasien: s.pasien,
    jenisRawat: s.jenisRawat,
    episode: denganEncounter(s.episode, s.kondisi.encounter),
    masukAt,
    pulangAt,
    dpjp: s.dpjp,
    kelasHak: s.kelasHak,
    tarifRsBruto: s.tarif,
    kesiapan: kesiapan(s.kondisi, tenggat.bulanLayanan),
    tenggat,
  };
}

function seedKandidat(): KandidatDTO[] {
  const k: SeedKandidat[] = [
    {
      kunjunganId: "kj-ri-101",
      noSep: "0301R0011225V000412",
      pasien: pasien("ps-101", "Sri Wahyuni", "26110412", "P", "1964-03-18", "0001233011441"),
      jenisRawat: "RI",
      episode: episodeIgdRi("kj-igd-101", "kj-ri-101", hariLalu(7, 21, 40), hariLalu(7, 23, 55), hariLalu(2, 11), "Melati 2 · Kelas 2"),
      dpjp: "dr. Budi Santoso, Sp.JP",
      kelasHak: "2",
      tarif: 14_215_000,
      kondisi: { ...LENGKAP, encounter: true },
    },
    {
      kunjunganId: "kj-rj-102",
      noSep: "0301R0011225V000418",
      pasien: pasien("ps-102", "Bambang Sutrisno", "26110418", "L", "1978-07-02", "0001233098712"),
      jenisRawat: "RJ",
      episode: episodeTunggal("kj-rj-102", "RawatJalan", hariLalu(0, 8, 30), hariLalu(0, 10, 5), "Poli Penyakit Dalam"),
      dpjp: "dr. Andini Pratiwi, Sp.PD",
      kelasHak: "3",
      tarif: 385_000,
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true },
    },
    {
      kunjunganId: "kj-ri-103",
      noSep: "0301R0011225V000397",
      pasien: pasien("ps-103", "Nur Aisyah", "26110397", "P", "1997-11-23", "0002011177120"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-103", "RawatInap", hariLalu(6, 7, 15), hariLalu(3, 10), "Bersalin · Kelas 3"),
      dpjp: "dr. Lestari Hanum, Sp.OG",
      kelasHak: "3",
      tarif: 8_940_000,
      kondisi: { ...LENGKAP, invoiceFinal: false },
    },
    {
      kunjunganId: "kj-ri-104",
      noSep: "0301R0011225V000431",
      pasien: pasien("ps-104", "Hendra Gunawan", "26110431", "L", "1955-01-09", "0001876501123"),
      jenisRawat: "RI",
      episode: episodeIgdRi("kj-igd-104", "kj-ri-104", hariLalu(4, 2, 10), hariLalu(4, 4, 30), null, "Anggrek 1 · Kelas 1"),
      dpjp: "dr. Teguh Wibowo, Sp.P",
      kelasHak: "1",
      tarif: 9_870_000,
      kondisi: { ...LENGKAP, selesai: false, invoiceFinal: false },
    },
    {
      kunjunganId: "kj-igd-105",
      noSep: "0301R0011225V000440",
      pasien: pasien("ps-105", "Wulan Sari", "26110440", "P", null, "0003344556677"),
      jenisRawat: "RJ",
      episode: episodeTunggal("kj-igd-105", "IGD", hariLalu(1, 19, 20), hariLalu(1, 23, 10), "IGD"),
      dpjp: "dr. Hendra Wijaya, Sp.EM",
      kelasHak: "3",
      tarif: 1_120_000,
      kondisi: { ...LENGKAP, identitas: false },
    },
    {
      kunjunganId: "kj-ri-106",
      noSep: "0301R0011225V000376",
      pasien: pasien("ps-106", "Yusuf Maulana", "26110376", "L", "1972-05-30", "0001455667788"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-106", "RawatInap", hariLalu(9, 13), hariLalu(4, 9, 30), "Isolasi · Kelas 2"),
      dpjp: "dr. Teguh Wibowo, Sp.P",
      kelasHak: "2",
      tarif: 11_350_000,
      kondisi: { ...LENGKAP, tb: true, sitbValid: false, encounter: true },
    },
    {
      kunjunganId: "kj-rj-107",
      noSep: "0301R0011125V002981",
      pasien: pasien("ps-107", "Ratna Dewi", "25100981", "P", "1960-08-14", "0001200300400"),
      jenisRawat: "RJ",
      episode: episodeTunggal("kj-rj-107", "RawatJalan", hariLalu(5, 7), hariLalu(5, 12, 30), "Unit Hemodialisis"),
      dpjp: "dr. Yohana Kristanti, Sp.PD-KGH",
      kelasHak: "3",
      tarif: 1_045_000,
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true, nikDukcapil: true },
    },
    {
      kunjunganId: "kj-ri-108",
      noSep: "0301R0011125V002934",
      pasien: pasien("ps-108", "Dedi Kurniawan", "25102934", "L", "1986-02-11", "0002233445566"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-108", "RawatInap", hariLalu(16, 10), hariLalu(12, 14), "Seruni · VIP"),
      dpjp: "dr. Rahmat Hidayat, Sp.OT",
      kelasHak: "1",
      tarif: 38_760_000,
      kondisi: { ...LENGKAP, encounter: true },
    },
  ];
  return k.map(kandidatDari);
}

// ── Klaim ───────────────────────────────────────────────────

interface SeedKlaim {
  id: string;
  noSep: string;
  pasien: PasienRingkasDTO;
  jenisRawat: JenisRawat;
  episode: EpisodeSeed[];
  dpjp: string;
  kelasHak: KelasHak;
  isian: IsianSeed;
  tahap: KlaimTahap;
  kondisi: KondisiKesiapan;
  tarif: Partial<Record<TarifRsKunci, number>>;
  tidakTerpetakan?: TarifRsDTO["tidakTerpetakan"];
  koder: string;
  /** Mulai aktivitas klaim (jejak audit dihitung dari sini). */
  mulai: string;
  idrg?: { dx: KodeSeed[]; px: KodeSeed[]; grouping?: SeedGrouping };
  /** Koding INA-CBG; bila kosong disalin dari iDRG saat tahap ≥ InacbgKoding. */
  inacbg?: { dx?: KodeSeed[]; px?: KodeSeed[]; grouping?: SeedGrouping };
  basi?: string;
  galat?: Omit<GalatEklaimDTO, "at">;
  status?: { akhir: StatusBpjs; keterangan?: string; hariLalu: number };
}

function klaimDari(s: SeedKlaim, nomor: number): KlaimDetailDTO {
  const masukAt = s.episode[0].masukAt;
  const pulangAt = s.episode.at(-1)?.keluarAt ?? null;
  const tenggat = tenggatDari(pulangAt, masukAt);
  const i = indeksTahap(s.tahap);
  const at = plusMenit(s.mulai, 20);

  const kodingIdrg = s.idrg ? koding(s.id, "idrg", s.idrg.dx, s.idrg.px, s.koder, at) : [];
  const kodingInacbg =
    i >= indeksTahap("InacbgKoding") && s.idrg
      ? koding(s.id, "inacbg", s.inacbg?.dx ?? s.idrg.dx, s.inacbg?.px ?? s.idrg.px, s.koder, plusMenit(at, 40))
      : [];

  const runs = [
    ...(i >= indeksTahap("IdrgGrouped") && s.idrg?.grouping ? grouping(s.id, "idrg", s.idrg.grouping, s.koder, plusMenit(at, 25)) : []),
    ...(i >= indeksTahap("InacbgGrouped") && s.inacbg?.grouping ? grouping(s.id, "inacbg", s.inacbg.grouping, s.koder, plusMenit(at, 70)) : []),
  ];

  const audit = jejakAudit(s.id, s.tahap, s.mulai, s.koder, {
    stage2Idrg: Boolean(s.idrg?.grouping?.pilihan),
    stage2Inacbg: Boolean(s.inacbg?.grouping?.pilihan),
    galat: s.galat ? { method: s.galat.method, errorNo: s.galat.kode } : undefined,
  });
  const updatedAt = audit[0]?.at ?? s.mulai;
  const terkirim = s.tahap === "Terkirim";
  const kirimAt = terkirim ? audit.find((a) => a.method === "send_claim_individual")?.at ?? updatedAt : null;

  const riwayat: StatusBpjsRiwayatDTO[] = [];
  if (terkirim && kirimAt) {
    riwayat.push({ status: "BelumDiverifikasi", keterangan: "Terkirim ke pusat data", sumber: "ws", tanggal: kirimAt, oleh: null });
    if (s.status && s.status.akhir !== "BelumDiverifikasi") {
      riwayat.push({
        status: s.status.akhir,
        keterangan: s.status.keterangan ?? null,
        sumber: s.status.akhir === "Dibayar" ? "manual" : "ws",
        tanggal: hariLalu(s.status.hariLalu, 14),
        oleh: s.status.akhir === "Dibayar" ? VERIFIKATOR : null,
      });
    }
  }

  const tr = tarifRs(s.tarif, { tidakTerpetakan: s.tidakTerpetakan });

  return {
    id: s.id,
    noSep: s.noSep,
    kunjunganId: s.episode.find((e) => e.peran === "utama")?.kunjunganId ?? s.episode[0].kunjunganId,
    pasien: s.pasien,
    jenisRawat: s.jenisRawat,
    masukAt,
    pulangAt,
    dpjp: s.dpjp,
    tahap: s.tahap,
    statusBpjs: terkirim ? (riwayat.at(-1)?.status ?? "BelumDiverifikasi") : null,
    basi: { ya: Boolean(s.basi), alasan: s.basi ?? null },
    idrg: ringkasHasil(runs, "idrg", s.tahap),
    inacbg: ringkasHasil(runs, "inacbg", s.tahap),
    tarifRsBruto: tr.totalBruto,
    galat: s.galat ? { ...s.galat, at: audit.find((a) => a.hasil === "galat")?.at ?? updatedAt } : null,
    tenggat,
    koder: s.koder,
    updatedAt,
    version: nomor + 1,
    episode: denganEncounter(s.episode, s.kondisi.encounter),
    kelasHak: s.kelasHak,
    kesiapan: kesiapan(s.kondisi, tenggat.bulanLayanan),
    dataKlaim: dataKlaim({
      ...s.isian,
      jenisRawat: s.jenisRawat,
      kelasHak: s.kelasHak,
      masukAt,
      pulangAt,
      dpjp: s.dpjp,
      noSep: s.noSep,
      noKartuMasked: s.pasien.noKartuMasked,
      koder: s.koder,
    }),
    tarifRs: tr,
    klinis: s.idrg
      ? klinisDariKoding(s.id, s.episode, s.dpjp, s.idrg.dx, s.idrg.px)
      : klinisDari(s.id, s.episode, s.dpjp, KLINIS_KLAIM[s.id] ?? { dx: [], px: [] }),
    koding: [...kodingIdrg, ...kodingInacbg],
    grouping: runs,
    statusBpjsRiwayat: riwayat,
    audit,
    kirim: terkirim
      ? { status: "terkirim", kemkesAt: kirimAt, bpjsAt: kirimAt, keterangan: null }
      : { status: "belum", kemkesAt: null, bpjsAt: null, keterangan: null },
    sitb: sitbSeed(s),
    lastPulledAt: updatedAt,
  };
}

/** Status SITB contoh: kode TB dari koding iDRG/INA-CBG; tervalidasi bila kondisi `sitbValid`. */
function sitbSeed(s: SeedKlaim): SitbDTO {
  const kodeTb = [...new Set([...(s.idrg?.dx ?? []), ...(s.inacbg?.dx ?? [])].map(([kode]) => kode).filter((kode) => /^A1[5-9]/.test(kode)))];
  const valid = Boolean(s.kondisi.tb && s.kondisi.sitbValid);
  return {
    berlaku: Boolean(s.kondisi.tb) || kodeTb.length > 0,
    kodeTb,
    nomor: valid ? "3171052500142" : null,
    validAt: valid ? plusMenit(s.mulai, 30) : null,
    validOleh: valid ? s.koder : null,
  };
}

function seedKlaim(): KlaimDetailDTO[] {
  const k: SeedKlaim[] = [
    {
      id: "kl-201",
      noSep: "0301R0011225V000388",
      pasien: pasien("ps-201", "Joko Prasetyo", "25120005", "L", "1971-04-22", "0001234567891"),
      jenisRawat: "RI",
      episode: episodeIgdRi("kj-igd-201", "kj-ri-201", hariLalu(8, 3, 15), hariLalu(8, 6), hariLalu(3, 10), "ICU → Melati 1 · Kelas 1"),
      dpjp: "dr. Budi Santoso, Sp.JP",
      kelasHak: "1",
      isian: { caraMasuk: CARA.igd, discharge: PULANG.sembuh, tensi: [128, 82], icuHari: 2 },
      tahap: "Draft",
      kondisi: { ...LENGKAP, encounter: true },
      tarif: { prosedur_non_bedah: 21_400_000, tenaga_ahli: 3_200_000, keperawatan: 1_150_000, radiologi: 420_000, laboratorium: 1_860_000, kamar: 1_500_000, rawat_intensif: 4_800_000, obat: 2_310_000, alkes: 14_500_000, bmhp: 940_000 },
      koder: KODER_A,
      mulai: hariLalu(1, 9, 10),
      idrg: {
        dx: [["I21.0", "Infark miokard akut transmural dinding anterior"], ["I10", "Hipertensi esensial"]],
        px: [["36.07", "Pemasangan stent arteri koroner drug-eluting"], ["88.56", "Arteriografi koroner dua kateter"]],
      },
    },
    {
      id: "kl-202",
      noSep: "0301R0011225V000401",
      pasien: pasien("ps-202", "Siti Rahayu", "25120012", "P", "1994-09-05", "0001987654321"),
      jenisRawat: "RJ",
      episode: episodeTunggal("kj-rj-202", "RawatJalan", hariLalu(2, 9), hariLalu(2, 10, 40), "Poli Saraf"),
      dpjp: "dr. Fitri Handayani, Sp.N",
      kelasHak: "3",
      isian: { caraMasuk: CARA.fktp, discharge: PULANG.sembuh, tensi: [118, 76] },
      tahap: "Draft",
      kondisi: { ...LENGKAP, nikKoder: false },
      tarif: { konsultasi: 165_000, laboratorium: 98_000, obat: 142_000 },
      koder: KODER_B,
      mulai: hariLalu(0, 8, 20),
      galat: { kode: "E2006", pesan: "NIK koder tidak terdaftar di E-Klaim", kelas: "data", method: "set_claim_data" },
    },
    {
      id: "kl-203",
      noSep: "0301R0011225V000369",
      pasien: pasien("ps-203", "Budi Hartono", "25110369", "L", "1966-12-01", "0001555222333"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-203", "RawatInap", hariLalu(11, 14), hariLalu(6, 10), "Mawar 3 · Kelas 2"),
      dpjp: "dr. Andini Pratiwi, Sp.PD",
      kelasHak: "2",
      isian: { caraMasuk: CARA.poli, discharge: PULANG.sembuh, tensi: [142, 90] },
      tahap: "IdrgGrouped",
      kondisi: { ...LENGKAP, encounter: true },
      tarif: { prosedur_non_bedah: 1_250_000, tenaga_ahli: 1_600_000, keperawatan: 820_000, laboratorium: 1_340_000, kamar: 2_000_000, obat: 1_870_000, bmhp: 410_000 },
      koder: KODER_A,
      mulai: hariLalu(2, 13),
      basi: "Diagnosa klinis berubah sesudah data klaim dikirim (DPJP menambah diagnosa sekunder)",
      idrg: {
        dx: [["E11.52", "Diabetes melitus tipe 2 dengan gangren perifer"], ["I70.24", "Aterosklerosis arteri tungkai dengan ulkus"]],
        px: [["86.22", "Debridemen eksisional luka", 2]],
        grouping: {
          kode: "1004121",
          deskripsi: "Gangguan endokrin & metabolik dengan prosedur kulit, keparahan sedang",
          mdc: "10",
          costWeight: 1.42,
          tarif: 7_450_000,
          opsi: [
            { kode: "TU-DM01", deskripsi: "Top-up perawatan luka kronis", tarif: 650_000 },
            { kode: "TU-DM02", deskripsi: "Top-up terapi insulin intensif", tarif: 420_000 },
          ],
        },
      },
    },
    {
      id: "kl-204",
      noSep: "0301R0011225V000372",
      pasien: pasien("ps-204", "Dewi Lestari", "25110372", "P", "1999-06-19", "0002456789012"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-204", "RawatInap", hariLalu(10, 16), hariLalu(7, 9), "Melati 2 · Kelas 3"),
      dpjp: "dr. Arif Rahman, Sp.U",
      kelasHak: "3",
      isian: { caraMasuk: CARA.fktp, discharge: PULANG.sembuh, tensi: [110, 70] },
      tahap: "IdrgGrouped",
      kondisi: { ...LENGKAP },
      tarif: { prosedur_bedah: 3_100_000, tenaga_ahli: 1_200_000, keperawatan: 540_000, radiologi: 380_000, laboratorium: 620_000, kamar: 900_000, obat: 760_000, bmhp: 330_000 },
      koder: KODER_B,
      mulai: hariLalu(1, 15),
      galat: { kode: "3611199", pesan: "Hasil iDRG tidak bisa di-grouping: diagnosa tidak sesuai jenis kelamin", kelas: "grouping", method: "grouper · idrg · stage 1" },
      idrg: {
        dx: [["N40", "Hiperplasia prostat"], ["N20.0", "Batu ginjal"]],
        px: [["98.51", "ESWL ginjal"]],
        grouping: { kode: "3611199", deskripsi: "Ungroupable — diagnosa tidak sesuai jenis kelamin", mdc: "36", tarif: 0 },
      },
    },
    {
      id: "kl-205",
      noSep: "0301R0011225V000355",
      pasien: pasien("ps-205", "Ahmad Fauzi", "25110355", "L", "1981-10-03", "0001666777888"),
      jenisRawat: "RI",
      episode: episodeIgdRi("kj-igd-205", "kj-ri-205", hariLalu(12, 22), hariLalu(12, 23, 45), hariLalu(9, 11), "Teratai · Kelas 2"),
      dpjp: "dr. Yudha Permana, Sp.B",
      kelasHak: "2",
      isian: { caraMasuk: CARA.igd, discharge: PULANG.sembuh, tensi: [122, 80] },
      tahap: "IdrgFinal",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true },
      tarif: { prosedur_bedah: 4_850_000, tenaga_ahli: 1_350_000, keperawatan: 610_000, laboratorium: 540_000, radiologi: 300_000, kamar: 1_500_000, obat: 980_000, bmhp: 520_000 },
      koder: KODER_A,
      mulai: hariLalu(3, 10),
      idrg: {
        dx: [["K35.80", "Apendisitis akut tanpa peritonitis umum"]],
        px: [["47.09", "Apendektomi lainnya"]],
        grouping: { kode: "0601131", deskripsi: "Prosedur apendiks, keparahan ringan", mdc: "06", costWeight: 1.05, tarif: 7_120_000 },
      },
    },
    {
      id: "kl-206",
      noSep: "0301R0011225V000344",
      pasien: pasien("ps-206", "Rina Marlina", "25110344", "P", "1988-02-27", "0002789012345"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-206", "RawatInap", hariLalu(13, 10), hariLalu(8, 13), "Anggrek 2 · Kelas 2"),
      dpjp: "dr. Teguh Wibowo, Sp.P",
      kelasHak: "2",
      isian: { caraMasuk: null, discharge: PULANG.sembuh, tensi: [116, 74] },
      tahap: "InacbgKoding",
      kondisi: { ...LENGKAP, encounter: true },
      tarif: { prosedur_non_bedah: 640_000, tenaga_ahli: 1_400_000, keperawatan: 880_000, radiologi: 450_000, laboratorium: 1_120_000, kamar: 2_500_000, obat: 2_150_000, bmhp: 390_000 },
      koder: KODER_B,
      mulai: hariLalu(2, 9),
      galat: { kode: "E2101", pesan: "IM tidak berlaku: J18.90 tidak dikenal INA-CBG", kelas: "koding_inacbg", method: "idrg_to_inacbg_import" },
      idrg: {
        dx: [["J18.90", "Pneumonia, tidak spesifik"], ["E87.1", "Hiponatremia"]],
        px: [["93.94", "Terapi nebulizer", 6]],
        grouping: { kode: "0410141", deskripsi: "Pneumonia & infeksi saluran napas bawah, keparahan ringan", mdc: "04", costWeight: 0.88, tarif: 5_050_000 },
      },
      inacbg: { dx: [["J18.90", "Pneumonia, tidak spesifik", 1, true], ["E87.1", "Hiponatremia"]] },
    },
    {
      id: "kl-207",
      noSep: "0301R0011225V000351",
      pasien: pasien("ps-207", "Agung Setiawan", "25110351", "L", "1959-07-08", "0001100220033"),
      jenisRawat: "RJ",
      episode: episodeTunggal("kj-rj-207", "RawatJalan", hariLalu(6, 8), hariLalu(6, 13), "Poli Mata"),
      dpjp: "dr. Sinta Maharani, Sp.M",
      kelasHak: "3",
      isian: { caraMasuk: CARA.fktp, discharge: PULANG.sembuh, tensi: [134, 84] },
      tahap: "InacbgKoding",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true },
      tarif: { prosedur_bedah: 5_200_000, konsultasi: 150_000, alkes: 1_450_000, obat: 210_000, bmhp: 260_000 },
      koder: KODER_A,
      mulai: hariLalu(1, 10),
      idrg: {
        dx: [["H25.9", "Katarak senilis, tidak spesifik"]],
        px: [["13.41", "Fakoemulsifikasi dan aspirasi katarak"], ["13.71", "Pemasangan lensa intraokular"]],
        grouping: { kode: "0201091", deskripsi: "Prosedur lensa mata, rawat jalan", mdc: "02", costWeight: 0.97, tarif: 6_480_000 },
      },
    },
    {
      id: "kl-208",
      noSep: "0301R0011225V000338",
      pasien: pasien("ps-208", "Mega Puspita", "25110338", "P", "1995-04-30", "0002345678901"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-208", "RawatInap", hariLalu(14, 6), hariLalu(11, 10), "Bersalin · Kelas 3"),
      dpjp: "dr. Lestari Hanum, Sp.OG",
      kelasHak: "3",
      isian: { caraMasuk: CARA.fktp, discharge: PULANG.sembuh, tensi: [120, 78], persalinan: true },
      tahap: "InacbgGrouped",
      kondisi: { ...LENGKAP, encounter: true },
      tarif: { prosedur_bedah: 4_300_000, tenaga_ahli: 1_250_000, keperawatan: 700_000, laboratorium: 480_000, kamar: 900_000, obat: 820_000, bmhp: 610_000 },
      koder: KODER_B,
      mulai: hariLalu(4, 9),
      idrg: {
        dx: [["O82.0", "Persalinan dengan seksio sesarea elektif"], ["O34.2", "Perawatan ibu karena parut uterus bekas operasi"]],
        px: [["74.1", "Seksio sesarea segmen bawah"]],
        grouping: { kode: "1405111", deskripsi: "Seksio sesarea, keparahan ringan", mdc: "14", costWeight: 1.12, tarif: 6_910_000 },
      },
      inacbg: { grouping: { kode: "O-6-10-I", deskripsi: "Prosedur seksio sesarea ringan", tarif: 6_240_000 } },
    },
    {
      id: "kl-209",
      noSep: "0301R0011225V000329",
      pasien: pasien("ps-209", "Fajar Nugroho", "25110329", "L", "1968-03-12", "0001414141414"),
      jenisRawat: "RI",
      episode: episodeIgdRi("kj-igd-209", "kj-ri-209", hariLalu(15, 1), hariLalu(15, 3), hariLalu(10, 12), "Stroke Unit · Kelas 1"),
      dpjp: "dr. Fitri Handayani, Sp.N",
      kelasHak: "1",
      isian: { caraMasuk: CARA.igd, discharge: PULANG.sembuh, tensi: [150, 92], naikKelas: { kelas: "VIP", hari: 5, pembayar: "peserta" } },
      tahap: "InacbgFinal",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true, nikDukcapil: true },
      tarif: { prosedur_non_bedah: 890_000, tenaga_ahli: 2_400_000, keperawatan: 1_300_000, radiologi: 1_650_000, laboratorium: 980_000, kamar: 7_500_000, obat: 3_400_000, bmhp: 520_000 },
      koder: KODER_A,
      mulai: hariLalu(5, 9),
      idrg: {
        dx: [["I63.9", "Infark serebral, tidak spesifik"], ["I10", "Hipertensi esensial"]],
        px: [["87.03", "CT scan kepala"]],
        grouping: { kode: "0104141", deskripsi: "Stroke iskemik, keparahan sedang", mdc: "01", costWeight: 1.36, tarif: 8_240_000 },
      },
      inacbg: { grouping: { kode: "G-4-14-II", deskripsi: "Infark serebral sedang", tarif: 7_860_000 } },
    },
    {
      id: "kl-210",
      noSep: "0301R0011225V000317",
      pasien: pasien("ps-210", "Lukman Hakim", "25110317", "L", "1982-11-15", "0001313131313"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-210", "RawatInap", hariLalu(17, 11), hariLalu(12, 9), "Isolasi · Kelas 3"),
      dpjp: "dr. Teguh Wibowo, Sp.P",
      kelasHak: "3",
      isian: { caraMasuk: CARA.rs, discharge: PULANG.sembuh, tensi: [112, 72] },
      tahap: "InacbgFinal",
      kondisi: { ...LENGKAP, tb: true, sitbValid: false, encounter: true },
      tarif: { tenaga_ahli: 1_100_000, keperawatan: 780_000, radiologi: 420_000, laboratorium: 1_560_000, kamar: 1_500_000, obat: 1_240_000, bmhp: 280_000 },
      koder: KODER_B,
      mulai: hariLalu(5, 14),
      idrg: {
        dx: [["A15.0", "Tuberkulosis paru, terkonfirmasi bakteriologis"]],
        px: [["33.24", "Bronkoskopi tertutup dengan biopsi"]],
        grouping: { kode: "0410161", deskripsi: "Tuberkulosis paru dengan prosedur, keparahan ringan", mdc: "04", costWeight: 1.18, tarif: 6_020_000 },
      },
      inacbg: { grouping: { kode: "A-4-14-I", deskripsi: "Tuberkulosis ringan", tarif: 5_480_000 } },
    },
    {
      id: "kl-211",
      noSep: "0301R0011225V000298",
      pasien: pasien("ps-211", "Irfan Hidayat", "25110298", "L", "1963-01-25", "0001888999000"),
      jenisRawat: "RI",
      episode: episodeIgdRi("kj-igd-211", "kj-ri-211", hariLalu(20, 4), hariLalu(20, 6, 30), hariLalu(15, 10), "ICU → Melati 1 · Kelas 2"),
      dpjp: "dr. Budi Santoso, Sp.JP",
      kelasHak: "2",
      isian: { caraMasuk: CARA.igd, discharge: PULANG.sembuh, tensi: [126, 80], icuHari: 2 },
      tahap: "Final",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true, nikDukcapil: true },
      tarif: { prosedur_non_bedah: 18_900_000, tenaga_ahli: 2_900_000, keperawatan: 1_050_000, laboratorium: 1_420_000, radiologi: 380_000, kamar: 1_000_000, rawat_intensif: 4_800_000, obat: 1_980_000, alkes: 15_200_000, bmhp: 870_000 },
      koder: KODER_A,
      mulai: hariLalu(6, 9),
      idrg: {
        dx: [["I25.1", "Penyakit jantung aterosklerotik"], ["E78.5", "Hiperlipidemia"]],
        px: [
          ["36.07", "Pemasangan stent arteri koroner drug-eluting"],
          ["00.45", "Pemasangan satu stent vaskular"],
          ["37.22", "Kateterisasi jantung kiri"],
          ["88.56", "Arteriografi koroner dua kateter"],
        ],
        grouping: { kode: "0520131", deskripsi: "Prosedur kardiovaskular perkutan dengan stent, keparahan sedang", mdc: "05", costWeight: 4.86, tarif: 44_300_000 },
      },
      inacbg: {
        grouping: {
          kode: "I-1-40-II",
          deskripsi: "Prosedur kardiovaskular perkutan sedang",
          tarif: 31_600_000,
          opsi: [{ kode: "RR-04-III", deskripsi: "Special prosthesis: stent koroner", tarif: 9_800_000 }],
          pilihan: ["RR-04-III"],
          tarifStage2: 41_400_000,
        },
      },
    },
    {
      id: "kl-212",
      noSep: "0301R0011225V000286",
      pasien: pasien("ps-212", "Puji Astuti", "25110286", "P", "1969-09-09", "0001212121212"),
      jenisRawat: "RJ",
      episode: episodeTunggal("kj-rj-212", "RawatJalan", hariLalu(9, 7), hariLalu(9, 12), "Unit Hemodialisis"),
      dpjp: "dr. Yohana Kristanti, Sp.PD-KGH",
      kelasHak: "3",
      isian: { caraMasuk: CARA.fktp, discharge: PULANG.sembuh, tensi: [148, 88], hemodialisis: true },
      tahap: "Final",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true, nikDukcapil: true },
      tarif: { prosedur_non_bedah: 780_000, laboratorium: 95_000, obat: 64_000, bmhp: 106_000 },
      koder: KODER_B,
      mulai: hariLalu(3, 11),
      idrg: {
        dx: [["N18.5", "Penyakit ginjal kronik stadium 5"]],
        px: [["39.95", "Hemodialisis"]],
        grouping: { kode: "1103091", deskripsi: "Hemodialisis, rawat jalan", mdc: "11", costWeight: 0.21, tarif: 975_000 },
      },
      inacbg: { grouping: { kode: "N-3-15-0", deskripsi: "Prosedur hemodialisis", tarif: 925_000 } },
    },
    {
      id: "kl-213",
      noSep: "0301R0011125V002876",
      pasien: pasien("ps-213", "Andi Saputra", "25102876", "L", "1990-12-12", "0002020202020"),
      jenisRawat: "RJ",
      episode: episodeTunggal("kj-rj-213", "RawatJalan", hariLalu(13, 9), hariLalu(13, 10, 30), "Poli Penyakit Dalam"),
      dpjp: "dr. Andini Pratiwi, Sp.PD",
      kelasHak: "3",
      isian: { caraMasuk: CARA.fktp, discharge: PULANG.sembuh, tensi: [124, 82] },
      tahap: "Terkirim",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true },
      tarif: { konsultasi: 165_000, laboratorium: 245_000, obat: 188_000 },
      koder: KODER_A,
      mulai: hariLalu(4, 10),
      idrg: {
        dx: [["E11.9", "Diabetes melitus tipe 2 tanpa komplikasi"]],
        px: [],
        grouping: { kode: "1005011", deskripsi: "Diabetes, rawat jalan", mdc: "10", costWeight: 0.06, tarif: 238_000 },
      },
      inacbg: { grouping: { kode: "Q-5-44-0", deskripsi: "Penyakit kronis kecil lain-lain", tarif: 212_000 } },
      status: { akhir: "BelumDiverifikasi", hariLalu: 3 },
    },
    {
      id: "kl-214",
      noSep: "0301R0011125V002811",
      pasien: pasien("ps-214", "Yuni Kartika", "25102811", "P", "1980-05-05", "0002424242424"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-214", "RawatInap", hariLalu(30, 15), hariLalu(26, 10), "Mawar 1 · Kelas 2"),
      dpjp: "dr. Andini Pratiwi, Sp.PD",
      kelasHak: "2",
      isian: { caraMasuk: CARA.poli, discharge: PULANG.sembuh, tensi: [104, 66], transfusi: true },
      tahap: "Terkirim",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true },
      tarif: { tenaga_ahli: 1_200_000, keperawatan: 700_000, laboratorium: 1_180_000, pelayanan_darah: 1_440_000, kamar: 2_000_000, obat: 960_000, bmhp: 310_000 },
      koder: KODER_B,
      mulai: hariLalu(21, 9),
      idrg: {
        dx: [["D64.9", "Anemia, tidak spesifik"], ["K92.2", "Perdarahan saluran cerna, tidak spesifik"]],
        px: [["99.04", "Transfusi sel darah merah pekat", 3]],
        grouping: { kode: "1601121", deskripsi: "Gangguan sel darah merah, keparahan sedang", mdc: "16", costWeight: 0.74, tarif: 4_610_000 },
      },
      inacbg: { grouping: { kode: "D-4-13-II", deskripsi: "Anemia & gangguan sel darah merah sedang", tarif: 4_380_000 } },
      status: { akhir: "Pending", keterangan: "Lampirkan hasil Hb sebelum transfusi dan formulir permintaan darah", hariLalu: 6 },
    },
    {
      id: "kl-215",
      noSep: "0301R0011125V002790",
      pasien: pasien("ps-215", "Rudi Hartanto", "25102790", "L", "1956-08-30", "0001717171717"),
      jenisRawat: "RI",
      episode: episodeIgdRi("kj-igd-215", "kj-ri-215", hariLalu(33, 20), hariLalu(33, 22), hariLalu(28, 10), "Anggrek 1 · Kelas 3"),
      dpjp: "dr. Teguh Wibowo, Sp.P",
      kelasHak: "3",
      isian: { caraMasuk: CARA.igd, discharge: PULANG.sembuh, tensi: [132, 84] },
      tahap: "Terkirim",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true },
      tarif: { prosedur_non_bedah: 420_000, tenaga_ahli: 1_050_000, keperawatan: 820_000, radiologi: 380_000, laboratorium: 760_000, kamar: 1_500_000, obat: 1_640_000, bmhp: 290_000, sewa_alat: 450_000 },
      koder: KODER_A,
      mulai: hariLalu(24, 10),
      idrg: {
        dx: [["J44.1", "PPOK dengan eksaserbasi akut"]],
        px: [["93.94", "Terapi nebulizer", 8], ["93.96", "Terapi oksigen"]],
        grouping: { kode: "0410171", deskripsi: "PPOK, keparahan ringan", mdc: "04", costWeight: 0.81, tarif: 4_920_000 },
      },
      inacbg: { grouping: { kode: "J-4-17-I", deskripsi: "Penyakit paru obstruktif kronis ringan", tarif: 4_610_000 } },
      status: { akhir: "Layak", hariLalu: 9 },
    },
    {
      id: "kl-216",
      noSep: "0301R0011025V002655",
      pasien: pasien("ps-216", "Maria Ulfa", "25092655", "P", "1974-02-14", "0001919191919"),
      jenisRawat: "RI",
      episode: episodeTunggal("kj-ri-216", "RawatInap", hariLalu(58, 11), hariLalu(54, 9), "Mawar 2 · Kelas 1"),
      dpjp: "dr. Andini Pratiwi, Sp.PD",
      kelasHak: "1",
      isian: { caraMasuk: CARA.poli, discharge: PULANG.sembuh, tensi: [138, 86] },
      tahap: "Terkirim",
      kondisi: { ...LENGKAP, encounter: true, resumeTte: true },
      tarif: { tenaga_ahli: 1_300_000, keperawatan: 750_000, laboratorium: 1_250_000, kamar: 3_000_000, obat: 2_100_000, bmhp: 350_000 },
      koder: KODER_B,
      mulai: hariLalu(48, 9),
      idrg: {
        dx: [["E11.65", "Diabetes melitus tipe 2 dengan hiperglikemia"]],
        px: [],
        grouping: { kode: "1004011", deskripsi: "Diabetes, keparahan ringan", mdc: "10", costWeight: 0.69, tarif: 5_380_000 },
      },
      inacbg: { dx: [["E11.6", "Diabetes melitus tipe 2 dengan komplikasi lain"]], grouping: { kode: "E-4-10-I", deskripsi: "Diabetes melitus ringan", tarif: 5_120_000 } },
      status: { akhir: "Dibayar", keterangan: "Masuk pembayaran periode bulan lalu", hariLalu: 12 },
    },
    {
      id: "kl-217",
      noSep: "0301R0011125V002744",
      pasien: pasien("ps-217", "Slamet Widodo", "25102744", "L", "1958-06-21", "0001616161616"),
      jenisRawat: "RJ",
      episode: episodeTunggal("kj-rj-217", "RawatJalan", hariLalu(35, 8), hariLalu(35, 9, 40), "Poli Jantung"),
      dpjp: "dr. Budi Santoso, Sp.JP",
      kelasHak: "3",
      isian: { caraMasuk: CARA.fktp, discharge: PULANG.sembuh, tensi: [136, 88] },
      tahap: "Terkirim",
      kondisi: { ...LENGKAP, encounter: true },
      tarif: { konsultasi: 185_000, penunjang: 160_000, obat: 240_000 },
      koder: KODER_A,
      mulai: hariLalu(27, 10),
      idrg: {
        dx: [["I25.1", "Penyakit jantung aterosklerotik"]],
        px: [["89.52", "Elektrokardiogram"]],
        grouping: { kode: "0505011", deskripsi: "Penyakit jantung, rawat jalan", mdc: "05", costWeight: 0.09, tarif: 318_000 },
      },
      inacbg: { grouping: { kode: "Q-5-44-0", deskripsi: "Penyakit kronis kecil lain-lain", tarif: 212_000 } },
      status: { akhir: "TidakLayak", keterangan: "Kunjungan ulang poli yang sama < 7 hari tanpa indikasi medis tertulis", hariLalu: 15 },
    },
  ];
  return k.map(klaimDari);
}

export function buatDataContoh(): { kandidat: KandidatDTO[]; klaim: KlaimDetailDTO[] } {
  return { kandidat: seedKandidat(), klaim: seedKlaim() };
}
