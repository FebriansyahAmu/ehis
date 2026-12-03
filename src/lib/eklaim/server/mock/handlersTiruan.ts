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

function responsInacbg(h: HasilGrouperTiruan, k: KlaimTiruan, status: string) {
  const faktor: Record<KelasHak, number> = { "3": 1, "2": 1.2, "1": 1.4 };
  const dasar = h.tarif / faktor[kelasHakDari(k)];
  return {
    cbg: { code: h.kode, description: h.deskripsi, tariff: h.tarif },
    special_cmg_option: h.stage === "1" ? opsiWs(h.opsi) : [],
    special_cmg: opsiWs(h.opsi.filter((o) => h.pilihan.includes(o.kode))),
    tarif_alt: (["1", "2", "3"] as const).map((kl) => ({ kelas: `kelas_${kl}`, tarif_inacbg: Math.round((dasar * faktor[kl]) / 1000) * 1000 })),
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
const kodeTakBerlaku = (k: KlaimTiruan) => [
  ...k.inacbgDx.filter((c) => !referensiInacbg("dx", c)),
  ...k.inacbgPx.filter((c) => !referensiInacbg("px", c)),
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
    return galat("E2003", "Duplikasi nomor SEP", {
      duplicate: [{ nomor_sep: ada.nomorSep, patient_id: ada.patientId, admission_id: ada.admissionId, hospital_admission_id: ada.hospitalAdmissionId }],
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

function setKode(d: Data, sistem: "idrg" | "inacbg", jenis: "dx" | "px"): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");
  const notasi = teks(jenis === "dx" ? d.diagnosa : d.procedure);
  if (sistem === "idrg") {
    if (k.idrgStatus === "final") return galat("E2011", "iDRG sudah final");
    if (jenis === "dx") k.idrgDx = terapkanNotasi(k.idrgDx, notasi);
    else k.idrgPx = terapkanNotasi(k.idrgPx, notasi);
    k.idrg = null;
    return ok();
  }
  if (!k.inacbgDiimpor) return galat("E2011", "Koding iDRG belum diimpor ke INA-CBG");
  if (k.inacbgStatus === "final") return galat("E2011", "INA-CBG sudah final");
  const baru = terapkanNotasi(jenis === "dx" ? k.inacbgDx : k.inacbgPx, notasi);
  const takBerlaku = baru.filter((c) => !referensiInacbg(jenis, c));
  if (takBerlaku.length) return galat("E2101", `Kode IM tidak berlaku di INA-CBG: ${takBerlaku.join(", ")}`);
  if (jenis === "dx") k.inacbgDx = baru;
  else k.inacbgPx = baru;
  k.inacbg = null;
  return ok();
}

function getKode(d: Data, jenis: "dx" | "px"): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  const daftar = jenis === "dx" ? k.idrgDx : k.idrgPx;
  return ok({ response: { data: daftar.map((code, i) => ({ no: i + 1, code })) } });
}

function grouper(d: Data, m: Meta): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  const sistem = m.grouper === "inacbg" ? "inacbg" : "idrg";
  const stage = m.stage === "2" ? "2" : "1";
  if (k.klaimStatus === "final") return galat("E2009", "Klaim sudah final");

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
  k.inacbgDx = [];
  k.inacbgPx = [];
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
  return ok({ response: { data: { diagnosa: k.inacbgDx.join("#"), procedure: k.inacbgPx.join("#") } } });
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

function sendIndividual(d: Data): Jawaban {
  const k = klaimAtauKerangka(teks(d.nomor_sep));
  if (k.klaimStatus !== "final") return galat("E2011", "Klaim belum final");
  kirim(k);
  return ok({ response: { data: [itemKirim(k)] } });
}

function sendKolektif(d: Data): Jawaban {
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
        tgl_masuk: teks(k.data.tgl_masuk) || null,
        tgl_pulang: teks(k.data.tgl_pulang) || null,
        jenis_rawat: teks(k.data.jenis_rawat) || null,
        kelas_rawat: teks(k.data.kelas_rawat) || null,
        klaim_status_cd: k.klaimStatus,
        idrg_status_cd: k.idrgStatus,
        inacbg_status_cd: k.inacbgStatus,
        kemenkes_dc_status_cd: k.kemkesTerkirim ? "sent" : "unsent",
        bpjs_dc_status_cd: k.bpjsTerkirim ? "sent" : "unsent",
        coder_nm: k.coderNik ? "Koder (tiruan)" : null,
        grouper: {
          ...(k.idrg ? { response_idrg: responsIdrg(k.idrg, k.idrgStatus) } : {}),
          ...(k.inacbg ? { response_inacbg: responsInacbg(k.inacbg, k, k.inacbgStatus) } : {}),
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
  if (k.klaimStatus !== "final") return galat("E2011", "Klaim belum final");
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
  const reg = teks(d.nomor_register_sitb);
  if (!/^\d{6,}$/.test(reg)) return galat("E2066", "Nomor register SITB tidak valid");
  k.sitbRegister = reg;
  return ok({ response: { status: "VALID", detail: { nomor_register_sitb: reg } } });
}

function sitbInvalidate(d: Data): Jawaban {
  klaimAtauKerangka(teks(d.nomor_sep)).sitbRegister = null;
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
      return setKode(data, "idrg", "dx");
    case METHOD.idrgProcedureSet:
      return setKode(data, "idrg", "px");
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
      return setKode(data, "inacbg", "dx");
    case METHOD.inacbgProcedureSet:
      return setKode(data, "inacbg", "px");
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
