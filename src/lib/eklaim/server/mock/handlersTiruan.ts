import "server-only";

/**
 * Penangan method E-Klaim TIRUAN — meniru aturan tahap & kode galat E-Klaim 5.10.x (EKLAIM-WS-CONTRACTS
 * C-E1) agar seluruh jalur Service teruji tanpa instance E-Klaim. Grouper & referensi kode memakai modul
 * data contoh yang sama dengan FE (deterministik) → hasil server = hasil simulasi browser.
 *
 * DATA TIRUAN — kode DRG/CBG, tarif, status BPJS bukan data resmi.
 */

import { grouperIdrgContoh } from "@/lib/eklaim/dataContoh/grouperContoh";
import { grouperInacbgContoh } from "@/lib/eklaim/dataContoh/grouperInacbgContoh";
import { cariReferensiContoh, referensiInacbg } from "@/lib/eklaim/dataContoh/referensiKodeContoh";
import type { JenisRawat, KelasHak } from "@/lib/schemas/eklaim/klaim";
import { METHOD } from "../methods";
import {
  NIK_TIDAK_TERDAFTAR,
  klaimAtauKerangka,
  klaimBaru,
  state,
  terapkanNotasi,
  type HasilGrouperTiruan,
  type KlaimTiruan,
} from "./stateTiruan";

type Jawaban = Record<string, unknown>;
type Data = Record<string, unknown>;
type Meta = Record<string, unknown>;

const ok = (tambahan: Jawaban = {}): Jawaban => ({ metadata: { code: 200, message: "Ok" }, ...tambahan });
const galat = (errorNo: string, message: string, tambahan: Jawaban = {}): Jawaban => ({
  metadata: { code: 400, message, error_no: errorNo },
  ...tambahan,
});

const teks = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

/** `YYYY-MM-DD …` → `dd/mm/yyyy` — format tanggal `get_claim_data` E-Klaim (teruji dev 2026-12-04). */
const tglTampil = (v: unknown) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(teks(v));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
};
const angkaAtauNull = (v: unknown) => (teks(v) === "" ? null : Number(teks(v)));

/**
 * `data` koding iDRG seperti E-Klaim dev: notasi tersimpan + rincian per kode (teruji 2026-12-04). Tiruan
 * menyimpan daftar terurai, jadi kode beruntun digabung lagi jadi `kode+n` (`86.22+2` vs `86.22#86.22` tak dibedakan).
 */
function dataKode(daftar: string[]): Jawaban {
  const grup: { code: string; n: number }[] = [];
  for (const code of daftar) {
    const akhir = grup.at(-1);
    if (akhir?.code === code) akhir.n += 1;
    else grup.push({ code, n: 1 });
  }
  return {
    string: grup.map((g) => (g.n > 1 ? `${g.code}+${g.n}` : g.code)).join("#"),
    expanded: grup.map((g, i) => ({
      code: g.code,
      no: String(i + 1),
      validcode: "1",
      ...(g.n > 1 ? { multiplicity: g.n } : {}),
      metadata: { code: "200", message: "Ok" },
    })),
  };
}

// ── Turunan isian ───────────────────────────────────────────

const jenisRawatDari = (k: KlaimTiruan): JenisRawat => (k.data.jenis_rawat === "1" ? "RI" : "RJ");
const kelasHakDari = (k: KlaimTiruan): KelasHak => {
  const v = teks(k.data.kelas_rawat);
  return v === "1" || v === "2" ? v : "3";
};

function umurTahun(tglLahir: string, acuan: string): number | null {
  const lahir = /^(\d{4})-(\d{2})-(\d{2})/.exec(tglLahir);
  const ref = /^(\d{4})-(\d{2})-(\d{2})/.exec(acuan);
  if (!lahir || !ref) return null;
  let u = Number(ref[1]) - Number(lahir[1]);
  if (Number(ref[2]) * 100 + Number(ref[3]) < Number(lahir[2]) * 100 + Number(lahir[3])) u -= 1;
  return u < 0 ? null : u;
}

function masukanGrouper(k: KlaimTiruan, sistem: "idrg" | "inacbg") {
  return {
    dx: sistem === "idrg" ? k.idrgDx : k.inacbgDx,
    px: sistem === "idrg" ? k.idrgPx : k.inacbgPx,
    gender: (k.gender === "2" ? "P" : "L") as "L" | "P",
    umurTahun: umurTahun(k.tglLahir, teks(k.data.tgl_masuk) || "2026-01-01"),
    jenisRawat: jenisRawatDari(k),
    kelasHak: kelasHakDari(k),
  };
}

function hariRawat(k: KlaimTiruan): number | null {
  const a = Date.parse(teks(k.data.tgl_masuk).replace(" ", "T"));
  const b = Date.parse(teks(k.data.tgl_pulang).replace(" ", "T"));
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

const totalTarif = (h: HasilGrouperTiruan) =>
  h.tarif + h.opsi.filter((o) => h.pilihan.includes(o.kode)).reduce((s, o) => s + o.tarif, 0);

const opsiWs = (o: HasilGrouperTiruan["opsi"]) => o.map((x) => ({ code: x.kode, description: x.deskripsi, tariff: x.tarif }));

function responsIdrg(h: HasilGrouperTiruan, status: string) {
  return {
    mdc_number: h.mdc,
    mdc_description: h.mdc ? `MDC ${h.mdc}` : null,
    drg_code: h.kode,
    drg_description: h.deskripsi,
    cost_weight: h.costWeight,
    nbr: h.tarif,
    total_cost_weight: h.costWeight,
    total_tarif: totalTarif(h),
    topup: opsiWs(h.opsi.filter((o) => h.pilihan.includes(o.kode))),
    topup_options: h.stage === "1" ? opsiWs(h.opsi) : [],
    status_cd: status,
    script_version: "tiruan-1.0",
    logic_version: "iDRG-tiruan-2025",
  };
}

/**
 * Bentuk hasil BERHASIL E-Klaim dev 5.10.9 (teruji 2026-12-08): `cbg` tanpa tarif, tarif di tingkat atas sebagai
 * string (`tariff` = dibayar, `base_tariff` = dasar CBG), tanpa `sub_acute`/`chronic`, `special_cmg` = pilihan saja.
 */
function responsInacbg(h: HasilGrouperTiruan, k: KlaimTiruan, status: string) {
  const ditolak = !h.kode || h.kode.toUpperCase().startsWith("X");
  return {
    cbg: { code: h.kode, description: h.deskripsi },
    ...(ditolak ? {} : { tariff: String(totalTarif(h)), base_tariff: String(h.tarif) }),
    special_cmg_option: h.stage === "1" ? opsiWs(h.opsi) : [],
    special_cmg: opsiWs(h.opsi.filter((o) => h.pilihan.includes(o.kode))),
    kelas: `kelas_${kelasHakDari(k)}`,
    inacbg_version: "INA-CBG-tiruan-5.10",
    status_cd: status,
  };
}

// ── Penjaga umum ────────────────────────────────────────────

function cekNik(nik: unknown): Jawaban | null {
  const n = teks(nik);
  if (!n) return galat("E2005", "NIK coder is empty");
  if (n === NIK_TIDAK_TERDAFTAR) return galat("E2006", "NIK coder not registered");
  return null;
}

const adaTb = (dx: string[]) => dx.some((d) => /^A1[5-9]/.test(d));
// Prosedur berulang (`87.44+2`) tersimpan sebagai kode ganda — disebut sekali saja di pesan.
const kodeTakBerlaku = (k: KlaimTiruan) => [
  ...new Set([...k.inacbgDx.filter((c) => !referensiInacbg("dx", c)), ...k.inacbgPx.filter((c) => !referensiInacbg("px", c))]),
];

// ── Method ──────────────────────────────────────────────────

function newClaim(d: Data): Jawaban {
  const nomorSep = teks(d.nomor_sep);
  const ada = state.klaim.get(nomorSep);
  const identitas = {
    nomorSep,
    nomorRm: teks(d.nomor_rm),
    nomorKartu: teks(d.nomor_kartu),
    namaPasien: teks(d.nama_pasien),
    tglLahir: teks(d.tgl_lahir),
    gender: (teks(d.gender) === "2" ? "2" : "1") as "1" | "2",
  };
  if (ada && !ada.dibuatKerangka) {
    // Bentuk E-Klaim dev (teruji 2026-12-04): E2007, daftar duplikat TANPA id klaim.
    return galat("E2007", "Duplikasi nomor SEP", {
      duplicate: [{ nama_pasien: ada.namaPasien, nomor_rm: ada.nomorRm, tgl_masuk: teks(ada.data.tgl_masuk) }],
    });
  }
  const k = ada ? Object.assign(ada, identitas, { dibuatKerangka: false }) : klaimBaru(identitas);
  return ok({ response: { patient_id: k.patientId, admission_id: k.admissionId, hospital_admission_id: k.hospitalAdmissionId } });
}

function setClaimData(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");
  const nik = cekNik(d.coder_nik);
  if (nik) return nik;
  if (teks(d.payor_cd) === "JKN" && teks(d.payor_id) !== "3") return galat("E2033", "Payor ID tidak valid");
  if (d.upgrade_class_ind === "1" && teks(d.kelas_rawat || k.data.kelas_rawat) === "3") return galat("E2065", "Hak kelas 3 tidak bisa naik kelas");
  const gabung = { ...k.data, ...d };
  const los = hariRawat({ ...k, data: gabung });
  if (los !== null && Number(gabung.icu_los ?? 0) > los) return galat("E2013", "Lama rawat ICU melebihi lama rawat");
  if (los !== null && Number(gabung.upgrade_class_los ?? 0) > los) return galat("E2062", "Lama naik kelas melebihi lama rawat");
  k.data = gabung;
  k.coderNik = teks(d.coder_nik);
  // Isian berubah → hasil grouping lama tidak berlaku lagi (seperti E-Klaim).
  if (k.idrgStatus === "normal") k.idrg = null;
  if (k.inacbgStatus === "normal") k.inacbg = null;
  return ok();
}

/**
 * `nomorSep` = dari metadata untuk iDRG (teruji dev 2026-12-04); INA-CBG menerima metadata ATAU data (letak belum
 * teruji). INA-CBG: kode IM tanpa padanan boleh tersimpan (seperti hasil import) — grouping & final menolaknya E2101.
 */
function setKode(d: Data, sistem: "idrg" | "inacbg", jenis: "dx" | "px", nomorSep: unknown): Jawaban {
  if (!teks(nomorSep)) return galat("E2030", "Parameter tidak lengkap, nomor_sep kosong");
  const k = klaimAtauKerangka(teks(nomorSep));
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");
  const notasi = teks(jenis === "dx" ? d.diagnosa : d.procedure);
  if (sistem === "idrg") {
    if (k.idrgStatus === "final") return galat("E2011", "iDRG sudah final");
    if (jenis === "dx") k.idrgDx = terapkanNotasi(k.idrgDx, notasi);
    else k.idrgPx = terapkanNotasi(k.idrgPx, notasi);
    k.idrg = null;
    return ok({ data: dataKode(jenis === "dx" ? k.idrgDx : k.idrgPx) });
  }
  if (!k.inacbgDiimpor) return galat("E2011", "Koding iDRG belum diimpor ke INA-CBG");
  if (k.inacbgStatus === "final") return galat("E2011", "INA-CBG sudah final");
  const baru = terapkanNotasi(jenis === "dx" ? k.inacbgDx : k.inacbgPx, notasi);
  if (jenis === "dx") k.inacbgDx = baru;
  else k.inacbgPx = baru;
  k.inacbg = null;
  return ok();
}

function getKode(d: Data, jenis: "dx" | "px"): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  const daftar = jenis === "dx" ? k.idrgDx : k.idrgPx;
  return ok({ data: dataKode(daftar) });
}

function grouper(d: Data, m: Meta): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  const sistem = m.grouper === "inacbg" ? "inacbg" : "idrg";
  const stage = m.stage === "2" ? "2" : "1";
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");
  // Teruji dev 2026-12-04: grouper membaca kode tarif dari data klaim TERSIMPAN; kosong → E2014.
  if (stage === "1" && !teks(k.data.kode_tarif).trim()) return galat("E2014", "Kode tarif invalid");

  if (sistem === "idrg") {
    if (k.idrgStatus === "final") return galat("E2011", "iDRG sudah final");
    if (stage === "2") {
      if (!k.idrg) return galat("E2017", "Klaim belum di-grouping (stage 1)");
      const kode = teks(d.topup_codes);
      k.idrg = { ...k.idrg, stage: "2", pilihan: kode === "#" ? [] : kode.split("#").filter((c) => k.idrg!.opsi.some((o) => o.kode === c)) };
      return ok({ response_idrg: responsIdrg(k.idrg, "normal") });
    }
    if (!k.idrgDx.length) return galat("E2016", "Diagnosa utama iDRG belum diisi");
    const h = grouperIdrgContoh(masukanGrouper(k, "idrg"));
    k.idrg = { ...h, pilihan: [], stage: "1" };
    return ok({ response_idrg: responsIdrg(k.idrg, "normal") });
  }

  if (!k.inacbgDiimpor) return galat("E2011", "Koding iDRG belum diimpor ke INA-CBG");
  if (k.inacbgStatus === "final") return galat("E2011", "INA-CBG sudah final");
  if (stage === "2") {
    if (!k.inacbg) return galat("E2017", "Klaim belum di-grouping (stage 1)");
    const kode = teks(d.special_cmg);
    k.inacbg = { ...k.inacbg, stage: "2", pilihan: kode === "#" ? [] : kode.split("#").filter((c) => k.inacbg!.opsi.some((o) => o.kode === c)) };
    return ok({ response_inacbg: responsInacbg(k.inacbg, k, "normal") });
  }
  const takBerlaku = kodeTakBerlaku(k);
  if (takBerlaku.length) return galat("E2101", `Kode IM tidak berlaku di INA-CBG: ${takBerlaku.join(", ")}`);
  if (!k.inacbgDx.length) return galat("E2016", "Diagnosa utama INA-CBG belum diisi");
  const h = grouperInacbgContoh(masukanGrouper(k, "inacbg"));
  k.inacbg = { ...h, pilihan: [], stage: "1" };
  return ok({ response_inacbg: responsInacbg(k.inacbg, k, "normal") });
}

function idrgFinal(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (!k.idrg) return galat("E2017", "Klaim belum di-grouping");
  if (!k.idrg.valid) return galat("E2063", "Hasil grouper iDRG tidak valid (ungroupable)");
  k.idrgStatus = "final";
  return ok();
}

function idrgReedit(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");
  k.idrgStatus = "normal";
  k.inacbgDiimpor = false;
  k.inacbg = null;
  k.inacbgStatus = "normal";
  // Teruji dev 2026-12-05: koding INA-CBG hasil import TETAP tersimpan (`diagnosa`/`procedure` terisi), hanya
  // hasil grouper INA-CBG yang hilang. Tiruan tetap mewajibkan import ulang sebelum grouping INA-CBG.
  return ok();
}

function importInacbg(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.idrgStatus !== "final") return galat("E2011", "iDRG belum final");
  if (k.inacbgStatus === "final") return galat("E2011", "INA-CBG sudah final");
  k.inacbgDx = [...k.idrgDx];
  k.inacbgPx = [...k.idrgPx];
  k.inacbgDiimpor = true;
  k.inacbg = null;
  return ok({ response: { data: { diagnosa: dataKode(k.inacbgDx).string, procedure: dataKode(k.inacbgPx).string } } });
}

function inacbgFinal(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  const takBerlaku = kodeTakBerlaku(k);
  if (takBerlaku.length) return galat("E2101", `Kode IM tidak berlaku di INA-CBG: ${takBerlaku.join(", ")}`);
  if (!k.inacbg) return galat("E2017", "Klaim belum di-grouping INA-CBG");
  if (!k.inacbg.valid) return galat("E2063", "Hasil grouper INA-CBG tidak valid");
  k.inacbgStatus = "final";
  return ok();
}

function inacbgReedit(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");
  k.inacbgStatus = "normal";
  return ok();
}

function claimFinal(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  const nik = cekNik(d.coder_nik);
  if (nik) return nik;
  if (k.idrgStatus !== "final" || k.inacbgStatus !== "final") return galat("E2017", "Grouping iDRG dan INA-CBG harus final dulu");
  if (adaTb(k.idrgDx) && !k.sitbRegister) return galat("E2066", "Diagnosa TB wajib validasi SITB");
  k.klaimStatus = "final";
  k.coderNik = teks(d.coder_nik);
  return ok();
}

function reeditClaim(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.bpjsTerkirim) return galat("E2039", "Klaim sudah terkirim");
  k.klaimStatus = "normal";
  return ok();
}

const itemKirim = (k: KlaimTiruan) => ({
  SEP: k.nomorSep,
  tgl_pulang: teks(k.data.tgl_pulang) || null,
  kemkes_dc_status: k.kemkesTerkirim ? "sent" : "unsent",
  bpjs_dc_status: k.bpjsTerkirim ? "sent" : "unsent",
  cob_dc_status: "unsent",
});

function kirim(k: KlaimTiruan) {
  k.kemkesTerkirim = true;
  k.bpjsTerkirim = true;
  k.dikirimAt ??= Date.now();
}

/**
 * Simulasi pusat data tidak terjangkau untuk mencoba antrean kirim (EG-33) di mode mock:
 * `EKLAIM_TIRUAN_PUSAT_DATA=putus` → setiap kirim dijawab E2029 (klaim tidak terkirim).
 */
const pusatDataPutus = () => process.env.EKLAIM_TIRUAN_PUSAT_DATA === "putus";

function sendIndividual(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.klaimStatus !== "final") return galat("E2011", "Klaim belum final");
  if (pusatDataPutus()) return galat("E2029", "Gagal tersambung ke pusat data (simulasi tiruan)");
  kirim(k);
  return ok({ response: { data: [itemKirim(k)] } });
}

function sendKolektif(d: Data): Jawaban {
  if (pusatDataPutus()) return galat("E2029", "Gagal tersambung ke pusat data (simulasi tiruan)");
  const mulai = teks(d.start_dt);
  const akhir = teks(d.stop_dt);
  const jenis = teks(d.jenis_rawat);
  const terkirim: KlaimTiruan[] = [];
  for (const k of state.klaim.values()) {
    if (k.klaimStatus !== "final") continue;
    if (jenis !== "3" && teks(k.data.jenis_rawat) !== jenis) continue;
    const tgl = teks(k.data.tgl_pulang).slice(0, 10);
    if (!tgl || tgl < mulai || tgl > akhir) continue;
    kirim(k);
    terkirim.push(k);
  }
  return ok({ response: { data: terkirim.map(itemKirim) } });
}

function getClaimData(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  return ok({
    response: {
      data: {
        nomor_sep: k.nomorSep,
        nomor_rm: k.nomorRm,
        patient_id: k.patientId,
        admission_id: k.admissionId,
        hospital_admission_id: k.hospitalAdmissionId,
        tgl_masuk: tglTampil(k.data.tgl_masuk),
        tgl_pulang: tglTampil(k.data.tgl_pulang),
        jenis_rawat: angkaAtauNull(k.data.jenis_rawat),
        kelas_rawat: angkaAtauNull(k.data.kelas_rawat),
        cara_masuk: teks(k.data.cara_masuk) || null,
        discharge_status: angkaAtauNull(k.data.discharge_status),
        nama_dokter: teks(k.data.nama_dokter),
        kode_tarif: teks(k.data.kode_tarif),
        tarif_rs: k.data.tarif_rs ?? null,
        diagnosa_inagrouper: dataKode(k.idrgDx).string,
        procedure_inagrouper: dataKode(k.idrgPx).string,
        diagnosa: dataKode(k.inacbgDx).string,
        procedure: dataKode(k.inacbgPx).string,
        klaim_status_cd: k.klaimStatus,
        kemenkes_dc_status_cd: k.kemkesTerkirim ? "sent" : "unsent",
        bpjs_dc_status_cd: k.bpjsTerkirim ? "sent" : "unsent",
        coder_nm: k.coderNik ? "Koder (tiruan)" : null,
        // Status iDRG/INA-CBG hanya di sini (bukan tingkat atas); sebelum grouping response_inacbg = null.
        grouper: {
          response_idrg: k.idrg ? responsIdrg(k.idrg, k.idrgStatus) : { total_cost_weight: "0", total_tarif: "0", status_cd: k.idrgStatus },
          response_inacbg: k.inacbg ? responsInacbg(k.inacbg, k, k.inacbgStatus) : null,
          tarif_alt: null,
        },
      },
    },
  });
}

function getClaimStatus(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  const tgl = k.dikirimAt ? new Date(k.dikirimAt).toISOString().slice(0, 10) : null;
  return ok({
    response: {
      data: k.bpjsTerkirim
        ? { nomor_sep: k.nomorSep, tgl_pengajuan: tgl, kode_status: "1", nama_status: "Proses Verifikasi", keterangan: null, biaya_disetujui: null }
        : { nomor_sep: k.nomorSep, tgl_pengajuan: null, kode_status: "0", nama_status: "Belum diajukan", keterangan: null, biaya_disetujui: null },
    },
  });
}

function deleteClaim(d: Data): Jawaban {
  const nik = cekNik(d.coder_nik);
  if (nik) return nik;
  const k = state.klaim.get(teks(d.nomor_sep));
  if (!k) return ok(); // idempoten: sudah tidak ada
  if (k.klaimStatus === "final" || k.bpjsTerkirim) return galat("E2038", "Klaim sudah diproses");
  state.klaim.delete(k.nomorSep);
  return ok();
}

/** PDF satu halaman minimal (base64) — cukup untuk uji alur unduh. */
function pdfTiruan(k: KlaimTiruan): string {
  const isi = `BT /F1 14 Tf 60 760 Td (Klaim ${k.nomorSep} - TIRUAN E-Klaim) Tj ET`;
  const pdf = [
    "%PDF-1.4",
    "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj",
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj",
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj",
    `4 0 obj<</Length ${isi.length}>>stream\n${isi}\nendstream endobj`,
    "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj",
    "trailer<</Root 1 0 R>>",
    "%%EOF",
  ].join("\n");
  return Buffer.from(pdf, "latin1").toString("base64");
}

function claimPrint(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  // Teruji dev 2026-12-05: klaim belum final → E2018.
  if (k.klaimStatus !== "final") return galat("E2018", "Klaim belum final");
  return ok({ data: pdfTiruan(k) });
}

function cari(d: Data, sistem: "idrg" | "inacbg", jenis: "dx" | "px"): Jawaban {
  const hasil = cariReferensiContoh({ sistem, jenis, q: teks(d.keyword) }, 25);
  if (!hasil.length) return ok({ response: { count: 0, data: "EMPTY" } });
  const data =
    sistem === "inacbg"
      ? hasil.map((r) => [r.deskripsi, r.kode])
      : hasil.map((r) => ({ code: r.kode, description: r.deskripsi, validcode: "1", accpdx: "Y", asterisk: "0", im: r.berlakuInacbg ? "0" : "1" }));
  return ok({ response: { count: data.length, data } });
}

function sitbValidate(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");
  const reg = teks(d.nomor_register_sitb);
  if (!/^\d{6,}$/.test(reg)) return galat("E2066", "Nomor register SITB tidak valid");
  k.sitbRegister = reg;
  return ok({ response: { status: "VALID", detail: { nomor_register_sitb: reg } } });
}

function sitbInvalidate(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");
  k.sitbRegister = null;
  return ok();
}

function updatePatient(d: Data, m: Meta): Jawaban {
  const rm = teks(m.nomor_rm) || teks(d.nomor_rm);
  for (const k of state.klaim.values()) {
    if (k.nomorRm !== rm) continue;
    k.nomorKartu = teks(d.nomor_kartu) || k.nomorKartu;
    k.namaPasien = teks(d.nama_pasien) || k.namaPasien;
    k.tglLahir = teks(d.tgl_lahir) || k.tglLahir;
    k.gender = teks(d.gender) === "2" ? "2" : "1";
  }
  return ok();
}

let nomorKlaimBaru = 0;
function generateClaimNumber(): Jawaban {
  nomorKlaimBaru += 1;
  return ok({ response: { claim_number: `TIRUAN${String(nomorKlaimBaru).padStart(8, "0")}` } });
}

/** Router method → penangan. Method tak dikenal = E2099 seperti E-Klaim. */
export function layaniTiruan(method: string, data: Data, meta: Meta): Jawaban {
  switch (method) {
    case METHOD.newClaim:
      return newClaim(data);
    case METHOD.updatePatient:
      return updatePatient(data, meta);
    case METHOD.deletePatient:
      return cekNik(data.coder_nik) ?? ok();
    case METHOD.setClaimData:
      return setClaimData(data);
    case METHOD.idrgDiagnosaSet:
      return setKode(data, "idrg", "dx", meta.nomor_sep);
    case METHOD.idrgProcedureSet:
      return setKode(data, "idrg", "px", meta.nomor_sep);
    case METHOD.idrgDiagnosaGet:
      return getKode(data, "dx");
    case METHOD.idrgProcedureGet:
      return getKode(data, "px");
    case METHOD.grouper:
      return grouper(data, meta);
    case METHOD.idrgGrouperFinal:
      return idrgFinal(data);
    case METHOD.idrgGrouperReedit:
      return idrgReedit(data);
    case METHOD.idrgToInacbgImport:
      return importInacbg(data);
    case METHOD.inacbgDiagnosaSet:
      return setKode(data, "inacbg", "dx", meta.nomor_sep ?? data.nomor_sep);
    case METHOD.inacbgProcedureSet:
      return setKode(data, "inacbg", "px", meta.nomor_sep ?? data.nomor_sep);
    case METHOD.inacbgGrouperFinal:
      return inacbgFinal(data);
    case METHOD.inacbgGrouperReedit:
      return inacbgReedit(data);
    case METHOD.claimFinal:
      return claimFinal(data);
    case METHOD.reeditClaim:
      return reeditClaim(data);
    case METHOD.sendClaim:
      return sendKolektif(data);
    case METHOD.sendClaimIndividual:
      return sendIndividual(data);
    case METHOD.getClaimData:
      return getClaimData(data);
    case METHOD.getClaimStatus:
      return getClaimStatus(data);
    case METHOD.deleteClaim:
      return deleteClaim(data);
    case METHOD.claimPrint:
      return claimPrint(data);
    case METHOD.searchDiagnosisInagrouper:
      return cari(data, "idrg", "dx");
    case METHOD.searchProceduresInagrouper:
      return cari(data, "idrg", "px");
    case METHOD.searchDiagnosis:
      return cari(data, "inacbg", "dx");
    case METHOD.searchProcedures:
      return cari(data, "inacbg", "px");
    case METHOD.generateClaimNumber:
      return generateClaimNumber();
    case METHOD.sitbValidate:
      return sitbValidate(data);
    case METHOD.sitbInvalidate:
      return sitbInvalidate(data);
    default:
      return galat("E2099", `Method ${method} tidak dikenal`);
  }
}
