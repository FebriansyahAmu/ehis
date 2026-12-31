import "server-only";

/**
 * Pembangun payload E-Klaim dari DB (EKL-R5) — `new_claim` (C-D01) dan `set_claim_data` (C-D02) —
 * SEKALIGUS tampilan isian (`KelompokIsianDTO`) dari sumber yang sama, agar yang dilihat koder = yang
 * dikirim. Aturan turunan: C-D04 cara masuk, C-D05 cara pulang, C-D06 kelas & naik kelas. Hari ICU dan hari naik
 * kelas = segmen rawat episode (riwayat mutasi, sensus 24.00) — aturan yang sama dengan tagihan akomodasi. Jam
 * ventilator = catatan tab Ventilator (invasif, dipotong ke rentang episode — lib/services/ventilasi).
 *
 * Hash (deteksi basi, EKL-FR-B8) dihitung dari payload TANPA `coder_nik` — koder berbeda tidak membuat
 * data basi. Isian ventilator NETRAL (rawat inap tanpa ventilasi: `use_ind` 0, jam 0) juga dikeluarkan dari hash,
 * agar klaim yang datanya terkirim sebelum isian ini ada tidak ikut basi; nilai netral tetap DIKIRIM (inkremental —
 * menghapus nilai lama di E-Klaim bila catatan ventilator dihapus). Snapshot (C-S05) tanpa identitas.
 */

import { createHash } from "node:crypto";
import { hariIcu } from "@/lib/ruangan/jenisRuangan";
import { rsTimeZone } from "@/lib/time/rsTime";
import type { NewClaimData, SetClaimDataData } from "@/lib/eklaim/server/kontrak";
import type { IsianKlaimDTO, KelompokIsianDTO } from "@/lib/schemas/eklaim/klaim";
import type { z } from "zod";
import {
  dpjpDari,
  jenisRawatDari,
  kelasHakDari,
  masukDari,
  noKartuDari,
  pulangDari,
  sampaiAkhirRawat,
  ventilasiEpisode,
  type Episode,
  type KonteksEpisode,
} from "./episodeService";
import { alokasiHari, segmenEpisode } from "@/lib/services/segmenRawat";
import { lamaRawat, tanggalLahirWs, waktuWs } from "./kesiapan";
import type { HasilTarifRs } from "./tarifRs";

export interface DataKlaimDibangun {
  newClaim: z.input<typeof NewClaimData>;
  setClaimData: SetClaimDataData;
  isian: KelompokIsianDTO[];
  hash: string;
  /** Payload tanpa identitas untuk `eklaim.data_snapshot`. */
  snapshot: Record<string, unknown>;
}

function isian(
  kunci: string,
  label: string,
  tampil: string,
  asal: IsianKlaimDTO["asal"],
  sumber: string,
  extra: Partial<Pick<IsianKlaimDTO, "kode" | "gap" | "catatan">> = {},
): IsianKlaimDTO {
  return { kunci, label, tampil, asal, sumber, kode: extra.kode ?? null, gap: extra.gap ?? null, catatan: extra.catatan ?? null };
}

const fmtWaktu = () =>
  new Intl.DateTimeFormat("id-ID", { timeZone: rsTimeZone(), day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// C-D04
function caraMasuk(ep: Episode): { kode: NonNullable<SetClaimDataData["cara_masuk"]>; label: string; sumber: string } | null {
  if (ep.anggota.some((a) => a.k.unit === "IGD")) {
    return { kode: "emd", label: "Dari IGD", sumber: ep.utama.unit === "IGD" ? "Kunjungan IGD" : "Episode IGD → rawat inap (SPRI)" };
  }
  const asal = (ep.utama.asalMasuk ?? "").toLowerCase();
  if (ep.utama.unit === "RawatInap" && asal.includes("igd")) return { kode: "emd", label: "Dari IGD", sumber: "Asal masuk rawat inap" };
  if (ep.utama.unit === "RawatInap" && asal.includes("poli")) return { kode: "outp", label: "Dari rawat jalan", sumber: "Asal masuk rawat inap" };
  if (ep.utama.rujukan?.asalRujukan === "Faskes1") return { kode: "gp", label: "Rujukan FKTP", sumber: "Rujukan masuk BPJS" };
  if (ep.utama.rujukan?.asalRujukan === "Faskes2") return { kode: "hosp-trans", label: "Rujukan RS lain", sumber: "Rujukan masuk BPJS" };
  return null;
}

// C-D05
const DISCHARGE: Record<string, [NonNullable<SetClaimDataData["discharge_status"]>, string]> = {
  Pulang: ["1", "Atas persetujuan dokter"],
  Rujuk: ["2", "Dirujuk"],
  APS: ["3", "Atas permintaan sendiri"],
  Meninggal: ["4", "Meninggal"],
};

// C-D06 — kode V-Claim `klsRawatNaik` / `pembiayaan` → kode E-Klaim.
const KELAS_NAIK: Record<string, NonNullable<SetClaimDataData["upgrade_class_class"]>> = { "1": "vvip", "2": "vip", "3": "kelas_1", "4": "kelas_2" };
const PEMBAYAR: Record<string, NonNullable<SetClaimDataData["upgrade_class_payor"]>> = { "1": "peserta", "2": "pemberi_kerja", "3": "asuransi_tambahan" };
const LABEL_PEMBAYAR: Record<string, string> = { peserta: "peserta", pemberi_kerja: "pemberi kerja", asuransi_tambahan: "asuransi tambahan" };
/** Urutan kelas bangsal (kecil = lebih tinggi) — hari di kelas di atas hak = hari naik kelas. */
const PERINGKAT: Record<string, number> = { VIP: 0, Kelas_1: 1, Kelas_2: 2, Kelas_3: 3 };

/** Hari ICU & hari naik kelas episode dari segmen rawat. */
function hariKhusus(ep: Episode, ctx: KonteksEpisode, pulang: Date | null, hak: string) {
  const hari = alokasiHari(segmenEpisode(ep.anggota.map((a) => sampaiAkhirRawat(a.k, ctx)), ctx.mutasi, pulang));
  const icu = hari.filter((h) => hariIcu(h.kelas, ctx.hcuIcu));
  const peringkat = (k: string | null) => (k ? PERINGKAT[k] : undefined);
  return {
    icu: icu.length,
    icuMinimum: icu.some((h) => h.minimum),
    hcu: hari.filter((h) => h.kelas === "HCU").length,
    naik: hari.filter((h) => (peringkat(h.kelas) ?? 99) < Number(hak)).length,
  };
}

function catatanVentilator(v: { rentang: unknown[]; berjalan: boolean; terpotong: boolean }): string[] {
  return [
    v.rentang.length > 1
      ? `${v.rentang.length} episode pemakaian — E-Klaim menerima satu rentang (mulai pertama sampai selesai terakhir); jam = total pemakaian.`
      : null,
    v.berjalan ? "Masih tercatat berjalan — dihitung sampai pulang. Catat jam selesai di tab Ventilator." : null,
    v.terpotong ? "Sebagian pemakaian di luar rentang episode klaim, tidak dihitung." : null,
  ].filter((x): x is string => x !== null);
}

export function bangunDataKlaim(
  ep: Episode,
  ctx: KonteksEpisode,
  tarif: HasilTarifRs,
  opts: { coderNik: string; koderNama: string; kodeTarif: string | null; td: { sistole: number; diastole: number } | null },
): DataKlaimDibangun {
  const ri = jenisRawatDari(ep) === "RI";
  const kelas = kelasHakDari(ep);
  const masuk = masukDari(ep);
  const pulang = pulangDari(ep, ctx);
  const los = lamaRawat(masuk, pulang);
  const dpjp = dpjpDari(ep, ctx);
  const cm = caraMasuk(ep);
  const disp = ctx.disposisi.get(ep.utama.id);
  const dc = disp ? (DISCHARGE[disp.jenis] ?? (["5", "Lain-lain"] as const)) : null;
  const noKartu = noKartuDari(ep);
  const noSep = ep.sep.noSep ?? "";
  const p = ep.utama.pasien;
  const fmt = fmtWaktu();

  const naikKelas = ri && ep.sep.naikKelas ? KELAS_NAIK[ep.sep.klsRawatNaik ?? ""] : undefined;
  const pembayar = naikKelas ? PEMBAYAR[ep.sep.pembiayaan ?? ""] : undefined;
  const hk = ri ? hariKhusus(ep, ctx, pulang, kelas) : { icu: 0, icuMinimum: false, hcu: 0, naik: 0 };
  const icu = hk.icu > 0;
  // Kelas kamar di atas hak tidak tercatat (data kelas kamar kosong) → cadangan lama: seluruh lama rawat.
  const hariNaik = hk.naik > 0 ? hk.naik : los;
  const catatanIcu = [
    hk.icuMinimum ? "ICU kurang dari semalam dihitung 1 hari (diambil dari hari ruangan lain, total tetap = lama rawat)." : null,
    hk.hcu > 0
      ? ctx.hcuIcu
        ? `Termasuk ${hk.hcu} hari HCU — HCU dihitung ICU (Konfigurasi E-Klaim).`
        : `${hk.hcu} hari di HCU tidak dihitung ICU (Konfigurasi E-Klaim).`
      : null,
  ].filter((x): x is string => x !== null);
  const vent = ri ? ventilasiEpisode(ep, ctx) : null;
  const pakaiVent = vent !== null && vent.jam > 0 && vent.mulai !== null && vent.selesai !== null;

  const setClaimData: SetClaimDataData = {
    nomor_sep: noSep,
    nomor_kartu: noKartu,
    tgl_masuk: waktuWs(masuk),
    ...(pulang ? { tgl_pulang: waktuWs(pulang) } : {}),
    cara_masuk: cm?.kode ?? "other",
    jenis_rawat: ri ? "1" : "2",
    kelas_rawat: kelas,
    ...(ri ? { icu_indikator: icu ? "1" : "0", icu_los: String(hk.icu) } : {}),
    ...(vent
      ? {
          ventilator_hour: String(vent.jam),
          ventilator:
            pakaiVent && vent.mulai && vent.selesai
              ? { use_ind: "1" as const, start_dttm: waktuWs(vent.mulai), stop_dttm: waktuWs(vent.selesai) }
              : { use_ind: "0" as const },
        }
      : {}),
    upgrade_class_ind: naikKelas ? "1" : "0",
    ...(naikKelas
      ? { upgrade_class_class: naikKelas, upgrade_class_los: String(hariNaik), ...(pembayar ? { upgrade_class_payor: pembayar } : {}) }
      : {}),
    ...(opts.td ? { sistole: opts.td.sistole, diastole: opts.td.diastole } : {}),
    ...(dc ? { discharge_status: dc[0] } : {}),
    tarif_rs: tarif.ws,
    ...(dpjp ? { nama_dokter: dpjp } : {}),
    ...(opts.kodeTarif ? { kode_tarif: opts.kodeTarif } : {}),
    payor_id: "3",
    payor_cd: "JKN",
    coder_nik: opts.coderNik,
  };

  const newClaim: z.input<typeof NewClaimData> = {
    nomor_kartu: noKartu,
    nomor_sep: noSep,
    nomor_rm: p.noRm,
    nama_pasien: p.nama,
    tgl_lahir: p.tanggalLahir ? tanggalLahirWs(p.tanggalLahir) : "",
    gender: p.gender === "P" ? "2" : "1",
  };

  const { coder_nik: _nik, ...tanpaNik } = setClaimData;
  void _nik;
  const { ventilator: _v, ventilator_hour: _vh, ...tanpaVent } = tanpaNik;
  void _v;
  void _vh;
  const hash = createHash("sha256").update(JSON.stringify(pakaiVent ? tanpaNik : tanpaVent), "utf8").digest("hex");
  const { nomor_kartu: _kartu, ...snapshot } = tanpaNik;
  void _kartu;

  // ── Tampilan isian (sumber sama dengan payload) ──
  const administrasi: IsianKlaimDTO[] = [
    isian("nomor_sep", "No. SEP", noSep, "ehis", "SEP terbit"),
    isian("nomor_kartu", "No. Kartu JKN", `${noKartu.slice(0, 4)}•••••${noKartu.slice(-4)}`, "ehis", "Penjamin BPJS pasien"),
    isian("tgl_masuk", "Tanggal masuk", fmt.format(masuk), "ehis", "Kunjungan pertama episode (jam RS)"),
    isian("tgl_pulang", "Tanggal pulang", pulang ? fmt.format(pulang) : "—", pulang ? "ehis" : "kosong", disp ? "Disposisi terakhir" : "Selesai kunjungan"),
    isian("jenis_rawat", "Jenis rawat", ri ? "Rawat inap" : "Rawat jalan", "turunan", "Unit kunjungan utama", { kode: ri ? "1" : "2" }),
    cm
      ? isian("cara_masuk", "Cara masuk", cm.label, "turunan", cm.sumber, { kode: cm.kode })
      : isian("cara_masuk", "Cara masuk", "Lainnya", "kosong", "Asal masuk tidak terpetakan", {
          kode: "other",
          gap: "EG-11",
          catatan: 'Dikirim sebagai "other" sampai cara masuk dicatat sebagai pilihan baku saat pendaftaran.',
        }),
    dc
      ? isian("discharge_status", "Cara pulang", dc[1], "turunan", `Disposisi terakhir · ${disp?.jenis.replace(/_/g, " ")}`, { kode: dc[0] })
      : isian("discharge_status", "Cara pulang", "—", "kosong", "Disposisi belum dicatat"),
    isian("nama_dokter", "DPJP", dpjp ?? "—", dpjp ? "ehis" : "kosong", "DPJP kunjungan utama"),
    opts.kodeTarif
      ? isian("kode_tarif", "Kode tarif RS", opts.kodeTarif, "konfigurasi", "Konfigurasi E-Klaim", { gap: "EG-19" })
      : isian("kode_tarif", "Kode tarif RS", "—", "kosong", "Belum diatur di konfigurasi E-Klaim", {
          gap: "EG-19",
          catatan: "Wajib untuk grouping: tanpa kode tarif, E-Klaim menyimpan isian ini kosong dan grouper menolak (E2014). Admin mengisinya di E-Klaim → Konfigurasi (mis. DP = RS kelas D pemerintah, sesuai SK kelas RS), lalu kirim ulang data klaim.",
        }),
    isian("payor_id", "Penjamin", "JKN", "konstanta", "Klaim JKN reguler", { kode: "3" }),
    isian("coder_nik", "NIK koder", `Akun ${opts.koderNama}`, "ehis", "NIK pegawai akun login (diambil server, tidak tampil)"),
  ];

  const kelasIsian: IsianKlaimDTO[] = [
    isian(
      "kelas_rawat",
      "Kelas rawat (hak)",
      ri ? `Kelas ${kelas}` : kelas === "1" ? "Poli eksekutif" : "Reguler",
      "ehis",
      ri ? "Hak kelas peserta di SEP" : "Jenis poli di SEP",
      { kode: kelas, ...(ri && ep.utama.titipan ? { catatan: "Pasien titipan (kamar ≠ hak kelas) — bukan naik kelas, dikirim sesuai hak." } : {}) },
    ),
    naikKelas
      ? isian(
          "upgrade_class_ind",
          "Naik kelas",
          `${naikKelas.replace("_", " ")} · ${hariNaik} hari${pembayar ? ` · dibayar ${LABEL_PEMBAYAR[pembayar]}` : ""}`,
          "turunan",
          "SEP naik kelas · hari dari riwayat ruangan",
          hk.naik > 0
            ? { kode: "1" }
            : {
                kode: "1",
                gap: "EG-09",
                catatan: "Riwayat ruangan tidak mencatat kamar di atas hak kelas — dihitung seluruh lama rawat. Periksa kelas kamar kunjungan.",
              },
        )
      : isian(
          "upgrade_class_ind",
          "Naik kelas",
          ri && ep.sep.naikKelas ? "Kode kelas naik tidak dikenal" : "Tidak",
          ri ? (ep.sep.naikKelas ? "kosong" : "ehis") : "tidak_berlaku",
          ri ? "SEP" : "Rawat jalan",
          { kode: "0", ...(ri && ep.sep.naikKelas ? { gap: "EG-09" } : {}) },
        ),
    ri
      ? isian("icu_los", "Hari rawat ICU", icu ? `${hk.icu} dari ${los} hari rawat` : "Tidak ada", "turunan", "Riwayat ruangan · sensus 24.00", {
          kode: String(hk.icu),
          ...(catatanIcu.length ? { catatan: catatanIcu.join(" ") } : {}),
        })
      : isian("icu_los", "Hari rawat ICU", "—", "tidak_berlaku", "Rawat jalan"),
    !vent
      ? isian("ventilator_hour", "Jam ventilator", "—", "tidak_berlaku", "Rawat jalan")
      : pakaiVent && vent.mulai && vent.selesai
        ? isian(
            "ventilator_hour",
            "Jam ventilator",
            `${vent.jam} jam · ${fmt.format(vent.mulai)} – ${fmt.format(vent.selesai)}`,
            "turunan",
            "Tab Ventilator rekam medis · ventilasi invasif",
            {
              kode: String(vent.jam),
              ...(catatanVentilator(vent).length ? { catatan: catatanVentilator(vent).join(" ") } : {}),
            },
          )
        : isian("ventilator_hour", "Jam ventilator", "Tidak ada", "ehis", "Tab Ventilator rekam medis — tidak ada ventilasi invasif", { kode: "0" }),
  ];

  const klinis: IsianKlaimDTO[] = [
    opts.td
      ? isian("sistole", "Tekanan darah", `${opts.td.sistole}/${opts.td.diastole} mmHg`, "turunan", "TTV terakhir episode", {
          catatan: "Aturan pilih (saat masuk atau terakhir) menunggu keputusan casemix — PRD Q-E9.",
        })
      : isian("sistole", "Tekanan darah", "—", "kosong", "TTV belum dicatat"),
  ];

  return {
    newClaim,
    setClaimData,
    isian: [
      { judul: "Administrasi", isian: administrasi },
      { judul: "Kelas & perawatan", isian: kelasIsian },
      { judul: "Data klinis", isian: klinis },
    ],
    hash,
    snapshot,
  };
}
