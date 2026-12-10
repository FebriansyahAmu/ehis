/**
 * Kontrak Zod per method E-Klaim (C-M01–C-M34, amplop C-T4). Request = bagian `data` yang dibangun
 * builder server dari DB (EKL-R5); respons divalidasi SEBELUM dipakai — bentuk tak dikenal = galat
 * kontrak, bukan `any` (EKL-R6).
 *
 * Field bertanda **[verifikasi]** belum dipastikan dari contoh respons resmi → skema TOLERAN
 * (`.passthrough()`, angka/teks dikoersi, field opsional) agar instance uji tidak langsung ditolak;
 * diperketat sesudah dicocokkan dengan E-Klaim uji (PRD Q-E1).
 *
 * **[teruji dev 2026-12-04]** = sudah dicocokkan dengan E-Klaim dev lewat `npm run eklaim:uji-kontrak`.
 */

import { z } from "zod";
import { METHOD } from "./methods";

// ── Primitif ────────────────────────────────────────────────

/** `YYYY-MM-DD HH:mm:ss` jam dinding RS (C-T6). */
export const TanggalWaktuWs = z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, "format YYYY-MM-DD HH:mm:ss");
export const TanggalWs = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "format YYYY-MM-DD");
const NoSep = z.string().trim().min(1).max(40);
const NoRm = z.string().trim().min(1).max(40);
const Nik = z.string().regex(/^\d{16}$/, "NIK 16 digit");
/** Notasi kode C-T5: `S71.0#A00.1`, `88.38+2`, `#` = hapus semua, "" = tanpa perubahan. */
const Notasi = z.string().max(2000);
/** Angka dari server bisa berupa string ("1.2345") — dikoersi, kosong → null. */
const AngkaLonggar = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : typeof v === "string" ? Number(v.replace(",", ".")) : v),
  z.number().nullable(),
);
const TeksLonggar = z.preprocess((v) => (v === null || v === undefined ? null : String(v)), z.string().nullable());

// ── Amplop respons (C-T4) ───────────────────────────────────

export const MetaRespons = z
  .object({
    code: z.union([z.number(), z.string()]).transform((v) => String(v)),
    message: z.string().optional().default(""),
    error_no: z.string().optional(),
    /** Gema nama method (dikirim sebagian method, mis. `idrg_diagnosa_get`). [teruji dev 2026-12-04] */
    method: z.string().optional(),
  })
  .passthrough();

export const AmplopRespons = z
  .object({
    metadata: MetaRespons,
    response: z.unknown().optional(),
    response_idrg: z.unknown().optional(),
    response_inacbg: z.unknown().optional(),
    data: z.unknown().optional(),
    duplicate: z.array(z.unknown()).optional(),
  })
  .passthrough();
export type AmplopRespons = z.infer<typeof AmplopRespons>;

// ── Request `data` per method ───────────────────────────────

export const NewClaimData = z.object({
  nomor_kartu: z.string().trim().min(1).max(20),
  nomor_sep: NoSep,
  nomor_rm: NoRm,
  nama_pasien: z.string().trim().min(1).max(200),
  tgl_lahir: TanggalWaktuWs,
  /** 1 = laki-laki, 2 = perempuan. */
  gender: z.enum(["1", "2"]),
});

export const UpdatePatientData = NewClaimData.omit({ nomor_sep: true });
export const DeletePatientData = z.object({ nomor_rm: NoRm, coder_nik: Nik });

const KunciTarifRs = [
  "prosedur_non_bedah", "prosedur_bedah", "konsultasi", "tenaga_ahli", "keperawatan", "penunjang", "radiologi",
  "laboratorium", "pelayanan_darah", "rehabilitasi", "kamar", "rawat_intensif", "obat", "obat_kronis",
  "obat_kemoterapi", "alkes", "bmhp", "sewa_alat",
] as const;
export const TarifRsWs = z.object(
  Object.fromEntries(KunciTarifRs.map((k) => [k, z.number().int().nonnegative()])) as Record<
    (typeof KunciTarifRs)[number],
    z.ZodNumber
  >,
);

/**
 * C-M04 `set_claim_data` (C-D02). INKREMENTAL — field yang tidak dikirim tidak berubah di E-Klaim,
 * jadi semua opsional kecuali identitas klaim, `coder_nik`, dan `payor_id`. `nomor_sep` juga di metadata.
 */
export const SetClaimDataData = z
  .object({
    nomor_sep: NoSep,
    nomor_kartu: z.string().trim().min(1).max(20),
    tgl_masuk: TanggalWaktuWs,
    tgl_pulang: TanggalWaktuWs.optional(),
    cara_masuk: z.enum(["gp", "hosp-trans", "mp", "outp", "inp", "emd", "born", "nursing", "psych", "rehab", "other"]).optional(),
    jenis_rawat: z.enum(["1", "2"]),
    kelas_rawat: z.enum(["1", "2", "3"]),
    adl_sub_acute: z.string().optional(),
    adl_chronic: z.string().optional(),
    icu_indikator: z.enum(["0", "1"]).optional(),
    icu_los: z.string().regex(/^\d+$/).optional(),
    ventilator_hour: z.string().regex(/^\d+$/).optional(),
    /** Manual WS 2022: `use_ind` 1/0 + rentang `yyyy-mm-dd hh:mm:ss`; `ventilator_hour` tetap dikirim (kompatibilitas). */
    ventilator: z
      .object({ use_ind: z.enum(["0", "1"]), start_dttm: TanggalWaktuWs.optional(), stop_dttm: TanggalWaktuWs.optional() })
      .strict()
      .refine((v) => v.use_ind === "0" || (v.start_dttm !== undefined && v.stop_dttm !== undefined), "ventilator use_ind=1 wajib start_dttm & stop_dttm")
      .optional(),
    upgrade_class_ind: z.enum(["0", "1"]).optional(),
    upgrade_class_class: z.enum(["kelas_1", "kelas_2", "vip", "vvip"]).optional(),
    upgrade_class_los: z.string().regex(/^\d+$/).optional(),
    upgrade_class_payor: z.enum(["peserta", "pemberi_kerja", "asuransi_tambahan"]).optional(),
    add_payment_pct: z.string().optional(),
    birth_weight: z.string().regex(/^\d+$/).optional(),
    sistole: z.number().int().min(0).max(400).optional(),
    diastole: z.number().int().min(0).max(300).optional(),
    discharge_status: z.enum(["1", "2", "3", "4", "5"]).optional(),
    tarif_rs: TarifRsWs.optional(),
    nama_dokter: z.string().max(200).optional(),
    kode_tarif: z.string().max(10).optional(),
    payor_id: z.string().min(1),
    payor_cd: z.string().min(1),
    cob_cd: z.string().optional(),
    coder_nik: Nik,
  })
  .strict();
export type SetClaimDataData = z.infer<typeof SetClaimDataData>;

const DenganSep = z.object({ nomor_sep: NoSep });
/**
 * C-M05/C-M07 — `nomor_sep` di METADATA, bukan data (E-Klaim dev menjawab E2030 "nomor_sep kosong" bila
 * hanya di data). [teruji dev 2026-12-04] — wajib-meta dijaga `META_KUNCI` di konektor.
 */
const DiagnosaSetIdrg = z.object({ diagnosa: Notasi });
const ProsedurSetIdrg = z.object({ procedure: Notasi });
/**
 * C-M14/C-M15 — letak `nomor_sep` belum teruji dev: manual menulis `data`, iDRG terbukti `metadata`. EHIS
 * mengirim di KEDUANYA (kunci berlebih diabaikan E-Klaim — teruji pada iDRG). [verifikasi C-T8 fase H]
 */
const DiagnosaSet = DenganSep.extend({ diagnosa: Notasi });
const ProsedurSet = DenganSep.extend({ procedure: Notasi });
const GrouperData = DenganSep.extend({
  /** Stage 2 iDRG: kode `topup_options` digabung `#`; `#` = tolak semua. */
  topup_codes: z.string().max(500).optional(),
  /** Stage 2 INA-CBG: kode `special_cmg_option` digabung `#`. */
  special_cmg: z.string().max(500).optional(),
});
const DenganSepNik = DenganSep.extend({ coder_nik: Nik });
export const SendClaimData = z.object({
  start_dt: TanggalWs,
  stop_dt: TanggalWs,
  /** 1 RI · 2 RJ · 3 semua. */
  jenis_rawat: z.enum(["1", "2", "3"]),
  /** 1 tanggal pulang · 2 tanggal grouping. */
  date_type: z.enum(["1", "2"]),
});
const Kata = z.object({ keyword: z.string().trim().min(1).max(100) });
const SitbValidate = DenganSep.extend({ nomor_register_sitb: z.string().trim().min(1).max(40) }); // [verifikasi nama field]

// ── Respons per method ──────────────────────────────────────

const Ok = AmplopRespons;

export const NewClaimRespons = AmplopRespons.extend({
  response: z
    .object({ patient_id: TeksLonggar, admission_id: TeksLonggar, hospital_admission_id: TeksLonggar })
    .passthrough(),
});

/** Kode + deskripsi dari daftar opsi (top-up / special CMG). [verifikasi nama field] */
const OpsiWs = z
  .object({
    code: TeksLonggar.optional(),
    description: TeksLonggar.optional(),
    tariff: AngkaLonggar.optional(),
    type: TeksLonggar.optional(),
  })
  .passthrough();

/**
 * C-M09/10 — `response_idrg`. [teruji dev 2026-12-05] angka dikirim sebagai string ("0.64"); `topup`/
 * `topup_options` ABSEN bila tidak ada top-up (bukan array kosong).
 */
export const HasilIdrgWs = z
  .object({
    mdc_number: TeksLonggar.optional(),
    mdc_description: TeksLonggar.optional(),
    drg_code: TeksLonggar,
    drg_description: TeksLonggar.optional(),
    cost_weight: AngkaLonggar.optional(),
    sub_acute_weight: AngkaLonggar.optional(),
    chronic_weight: AngkaLonggar.optional(),
    nbr: AngkaLonggar.optional(),
    total_cost_weight: AngkaLonggar.optional(),
    total_tarif: AngkaLonggar.optional(),
    topup: z.array(OpsiWs).optional().default([]),
    topup_options: z.array(OpsiWs).optional().default([]),
    status_cd: TeksLonggar.optional(),
    script_version: TeksLonggar.optional(),
    logic_version: TeksLonggar.optional(),
  })
  .passthrough();
export type HasilIdrgWs = z.infer<typeof HasilIdrgWs>;

/**
 * C-M16/17 — `response_inacbg`. Dua bentuk di E-Klaim dev 5.10:
 *   • HASIL BERHASIL [teruji dev 2026-12-08, 5.10.9]: `cbg{code,description}` TANPA tarif — tarif ada di
 *     tingkat atas: `tariff` (string, tarif yang dibayar) + `base_tariff` (tarif dasar CBG); `sub_acute`/
 *     `chronic` ABSEN, `special_cmg` = [] bila tak dipilih.
 *   • HASIL `X…` [teruji dev 2026-12-05, 5.10.8]: tanpa `tariff`, `sub_acute`/`chronic` `{code,description,
 *     tariff}` ada, `special_cmg` = 4 slot bertipe (Procedure/Prosthesis/Investigation/Drug) berkode kosong.
 * `cbg.tariff` tetap diterima (bentuk E-Klaim lama) sebagai cadangan. `special_cmg_option` absen bila tak ada opsi.
 */
export const HasilInacbgWs = z
  .object({
    cbg: z.object({ code: TeksLonggar, description: TeksLonggar.optional(), tariff: AngkaLonggar.optional() }).passthrough(),
    /** Tarif INA-CBG yang dibayar (string di kabel). [teruji dev 2026-12-08] */
    tariff: AngkaLonggar.optional(),
    /** Tarif dasar CBG sebelum tambahan. [teruji dev 2026-12-08] */
    base_tariff: AngkaLonggar.optional(),
    sub_acute: OpsiWs.optional(),
    chronic: OpsiWs.optional(),
    special_cmg_option: z.array(OpsiWs).optional().default([]),
    special_cmg: z.array(OpsiWs).optional().default([]),
    tarif_alt: z.array(z.object({ kelas: TeksLonggar.optional(), tarif_inacbg: AngkaLonggar.optional() }).passthrough()).optional(),
    kelas: TeksLonggar.optional(),
    inacbg_version: TeksLonggar.optional(),
    status_cd: TeksLonggar.optional(),
  })
  .passthrough();
export type HasilInacbgWs = z.infer<typeof HasilInacbgWs>;

export const GrouperRespons = AmplopRespons.extend({
  response_idrg: HasilIdrgWs.optional(),
  response_inacbg: HasilInacbgWs.optional(),
});

/** Rincian per kode koding iDRG — validitas dinilai E-Klaim per kode. [teruji dev 2026-12-04] */
export const KodeRincianWs = z
  .object({
    code: TeksLonggar,
    display: TeksLonggar.optional(),
    no: TeksLonggar.optional(),
    /** "1" = kode sah dipakai; selain itu ditolak grouper. */
    validcode: TeksLonggar.optional(),
    /** Jumlah dari notasi `kode+n` (hanya prosedur). */
    multiplicity: AngkaLonggar.optional(),
    metadata: MetaRespons.optional(),
  })
  .passthrough();

/**
 * C-M05–C-M08 — set & get koding iDRG menjawab bentuk SAMA di `data` tingkat atas: `string` = notasi tersimpan
 * C-T5 (`A09.0#E86`, `87.44+2` — jumlah tidak dipecah), `expanded` = rincian per kode. [teruji dev 2026-12-04]
 */
export const KodeIdrgRespons = AmplopRespons.extend({
  data: z
    .object({ string: z.string().optional().default(""), expanded: z.array(KodeRincianWs).optional().default([]) })
    .passthrough(),
});

/** C-M22/C-M23 — status kirim per SEP. [verifikasi nama field `kemkes_dc_status`/`bpjs_dc_status`] */
export const KirimItemWs = z
  .object({
    SEP: TeksLonggar.optional(),
    nomor_sep: TeksLonggar.optional(),
    tgl_pulang: TeksLonggar.optional(),
    kemkes_dc_status: TeksLonggar.optional(),
    kemkes_dc_Status: TeksLonggar.optional(),
    bpjs_dc_status: TeksLonggar.optional(),
    bpjs_dc_Status: TeksLonggar.optional(),
    cob_dc_status: TeksLonggar.optional(),
  })
  .passthrough();
export const KirimRespons = AmplopRespons.extend({
  response: z.object({ data: z.array(KirimItemWs).optional().default([]) }).passthrough().optional(),
});

/**
 * C-M24 — seluruh data klaim + hasil grouper + status. Tanggal dikembalikan `dd/mm/yyyy` (bukan format kirim
 * C-T6), angka kode (`jenis_rawat`, `kelas_rawat`, `gender`, `discharge_status`) sebagai number. [teruji dev 2026-12-04]
 */
export const DataKlaimWs = z
  .object({
    nomor_sep: TeksLonggar.optional(),
    nomor_rm: TeksLonggar.optional(),
    patient_id: TeksLonggar.optional(),
    admission_id: TeksLonggar.optional(),
    hospital_admission_id: TeksLonggar.optional(),
    tgl_masuk: TeksLonggar.optional(),
    tgl_pulang: TeksLonggar.optional(),
    jenis_rawat: TeksLonggar.optional(),
    kelas_rawat: TeksLonggar.optional(),
    /** normal | final */
    klaim_status_cd: TeksLonggar.optional(),
    /**
     * TIDAK dikirim E-Klaim dev 5.10 — status iDRG/INA-CBG ada di `grouper.response_*.status_cd`. Dipertahankan
     * opsional untuk versi lain. [teruji dev 2026-12-04]
     */
    idrg_status_cd: TeksLonggar.optional(),
    inacbg_status_cd: TeksLonggar.optional(),
    /** unsent | sent */
    kemenkes_dc_status_cd: TeksLonggar.optional(),
    bpjs_dc_status_cd: TeksLonggar.optional(),
    bpjs_klaim_status_cd: TeksLonggar.optional(),
    bpjs_klaim_status_nm: TeksLonggar.optional(),
    coder_nm: TeksLonggar.optional(),
    // ── Isi lain yang dikirim E-Klaim dev 5.10 [teruji dev 2026-12-04] ──
    kode_rs: TeksLonggar.optional(), kelas_rs: TeksLonggar.optional(), kode_tarif: TeksLonggar.optional(), payor_id: TeksLonggar.optional(), payor_nm: TeksLonggar.optional(), coder_nik: TeksLonggar.optional(),
    nama_pasien: TeksLonggar.optional(), nomor_kartu: TeksLonggar.optional(), tgl_lahir: TeksLonggar.optional(), gender: TeksLonggar.optional(), umur_tahun: TeksLonggar.optional(), umur_hari: TeksLonggar.optional(),
    cara_masuk: TeksLonggar.optional(), discharge_status: TeksLonggar.optional(), nama_dokter: TeksLonggar.optional(), berat_lahir: TeksLonggar.optional(), los: TeksLonggar.optional(),
    adl_sub_acute: TeksLonggar.optional(), adl_chronic: TeksLonggar.optional(), sistole: TeksLonggar.optional(), diastole: TeksLonggar.optional(),
    icu_indikator: TeksLonggar.optional(), icu_los: TeksLonggar.optional(), ventilator_hour: TeksLonggar.optional(),
    ventilator: z.object({ use_ind: TeksLonggar.optional(), start_dttm: TeksLonggar.optional(), stop_dttm: TeksLonggar.optional() }).passthrough().nullish(),
    upgrade_class_ind: TeksLonggar.optional(), upgrade_class_class: TeksLonggar.optional(), upgrade_class_los: TeksLonggar.optional(), upgrade_class_payor: TeksLonggar.optional(),
    add_payment_pct: TeksLonggar.optional(), add_payment_amt: TeksLonggar.optional(), tarif_poli_eks: TeksLonggar.optional(),
    dializer_single_use: TeksLonggar.optional(), alteplase_ind: TeksLonggar.optional(), kantong_darah: TeksLonggar.optional(),
    tarif_rs: z.record(z.string(), AngkaLonggar).nullish(),
    /** Koding tersimpan, notasi C-T5: `diagnosa`/`procedure` = INA-CBG · `*_inagrouper` = iDRG. */
    diagnosa: TeksLonggar.optional(), procedure: TeksLonggar.optional(), diagnosa_inagrouper: TeksLonggar.optional(), procedure_inagrouper: TeksLonggar.optional(),
    grouping_count: TeksLonggar.optional(), kemenkes_dc_sent_dttm: TeksLonggar.optional(), bpjs_dc_sent_dttm: TeksLonggar.optional(),
    /**
     * Sebelum grouping: `response_idrg` = `{total_cost_weight, total_tarif, status_cd}` (tanpa drg_code),
     * `response_inacbg` = null, `tarif_alt` = null. [teruji dev 2026-12-04]
     */
    grouper: z
      .object({
        response_idrg: HasilIdrgWs.nullish(),
        response_inacbg: HasilInacbgWs.nullish(),
        tarif_alt: z.array(z.unknown()).nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();
export type DataKlaimWs = z.infer<typeof DataKlaimWs>;
export const GetClaimDataRespons = AmplopRespons.extend({
  response: z.object({ data: DataKlaimWs }).passthrough(),
});

/** C-M25 — status klaim di BPJS. [verifikasi struktur] */
export const StatusKlaimWs = z
  .object({
    nomor_sep: TeksLonggar.optional(),
    tgl_pengajuan: TeksLonggar.optional(),
    kode_status: TeksLonggar.optional(),
    nama_status: TeksLonggar.optional(),
    keterangan: TeksLonggar.optional(),
    biaya_disetujui: AngkaLonggar.optional(),
  })
  .passthrough();
export const GetClaimStatusRespons = AmplopRespons.extend({
  response: z.object({ data: StatusKlaimWs }).passthrough(),
});

/** C-M27 — PDF base64. */
export const ClaimPrintRespons = AmplopRespons.extend({ data: z.string().min(1) });

/** C-M28–31 — hasil pencarian kode: `[nama, kode]` (INA-CBG) atau objek (iDRG). [teruji dev 2026-12-04] */
const BarisKodeWs = z.union([
  z.tuple([z.string(), z.string()]).rest(z.unknown()),
  z
    .object({
      code: TeksLonggar.optional(),
      description: TeksLonggar.optional(),
      validcode: TeksLonggar.optional(),
      accpdx: TeksLonggar.optional(),
      code_asterisk: TeksLonggar.optional(),
      asterisk: TeksLonggar.optional(),
      im: TeksLonggar.optional(),
    })
    .passthrough(),
]);
export type BarisKodeWs = z.infer<typeof BarisKodeWs>;
export const CariKodeRespons = AmplopRespons.extend({
  response: z
    .object({ count: AngkaLonggar.optional(), data: z.union([z.array(BarisKodeWs), z.string()]).optional() })
    .passthrough()
    .optional(),
});

export const GenerateClaimNumberRespons = AmplopRespons.extend({
  response: z.object({ claim_number: TeksLonggar }).passthrough(),
});

export const SitbRespons = AmplopRespons.extend({
  response: z.object({ status: TeksLonggar.optional(), detail: z.unknown().optional() }).passthrough().optional(),
});

// ── Peta kontrak ────────────────────────────────────────────

export const KONTRAK = {
  [METHOD.newClaim]: { data: NewClaimData, respons: NewClaimRespons },
  [METHOD.updatePatient]: { data: UpdatePatientData, respons: Ok },
  [METHOD.deletePatient]: { data: DeletePatientData, respons: Ok },
  [METHOD.setClaimData]: { data: SetClaimDataData, respons: Ok },
  [METHOD.idrgDiagnosaSet]: { data: DiagnosaSetIdrg, respons: KodeIdrgRespons },
  [METHOD.idrgDiagnosaGet]: { data: DenganSep, respons: KodeIdrgRespons },
  [METHOD.idrgProcedureSet]: { data: ProsedurSetIdrg, respons: KodeIdrgRespons },
  [METHOD.idrgProcedureGet]: { data: DenganSep, respons: KodeIdrgRespons },
  [METHOD.grouper]: { data: GrouperData, respons: GrouperRespons },
  [METHOD.idrgGrouperFinal]: { data: DenganSep, respons: Ok },
  [METHOD.idrgGrouperReedit]: { data: DenganSep, respons: Ok },
  [METHOD.idrgToInacbgImport]: { data: DenganSep, respons: Ok },
  [METHOD.inacbgDiagnosaSet]: { data: DiagnosaSet, respons: Ok },
  [METHOD.inacbgProcedureSet]: { data: ProsedurSet, respons: Ok },
  [METHOD.inacbgGrouperFinal]: { data: DenganSep, respons: Ok },
  [METHOD.inacbgGrouperReedit]: { data: DenganSep, respons: Ok },
  [METHOD.claimFinal]: { data: DenganSepNik, respons: Ok },
  [METHOD.reeditClaim]: { data: DenganSep, respons: Ok },
  [METHOD.sendClaim]: { data: SendClaimData, respons: KirimRespons },
  [METHOD.sendClaimIndividual]: { data: DenganSep, respons: KirimRespons },
  [METHOD.getClaimData]: { data: DenganSep, respons: GetClaimDataRespons },
  [METHOD.getClaimStatus]: { data: DenganSep, respons: GetClaimStatusRespons },
  [METHOD.deleteClaim]: { data: DenganSepNik, respons: Ok },
  [METHOD.claimPrint]: { data: DenganSep, respons: ClaimPrintRespons },
  [METHOD.searchDiagnosisInagrouper]: { data: Kata, respons: CariKodeRespons },
  [METHOD.searchProceduresInagrouper]: { data: Kata, respons: CariKodeRespons },
  [METHOD.searchDiagnosis]: { data: Kata, respons: CariKodeRespons },
  [METHOD.searchProcedures]: { data: Kata, respons: CariKodeRespons },
  [METHOD.generateClaimNumber]: { data: z.object({ payor_id: z.string().min(1) }), respons: GenerateClaimNumberRespons },
  [METHOD.sitbValidate]: { data: SitbValidate, respons: SitbRespons },
  [METHOD.sitbInvalidate]: { data: DenganSep, respons: Ok },
} as const;

export type Kontrak = typeof KONTRAK;
export type MethodKontrak = keyof Kontrak;
export type DataMethod<M extends MethodKontrak> = z.input<Kontrak[M]["data"]>;
export type ResponsMethod<M extends MethodKontrak> = z.output<Kontrak[M]["respons"]>;

/** Metadata tambahan untuk grouper (C-M09/10/16/17). */
export interface MetaGrouper {
  stage: "1" | "2";
  grouper: "idrg" | "inacbg";
}
